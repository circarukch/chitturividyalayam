import "server-only";
import { chapterMaterials } from "@/lib/material-text";
import { createServiceClient } from "@/lib/supabase/admin";
import { chapterInfo } from "@/lib/tutor-server";
import { readBatches, writeBatches, type BatchSummary, type LessonBatch } from "@/lib/tutor-status";
import { isLang, type Lang } from "@/lib/tutors";
import { getClient, LESSON_TAG } from "./client";
import { aiProblemForAdmin } from "./errors";
import { lessonRequest } from "./tutor";
import { plansForChapter } from "@/lib/teaching-plans";
import { logClaude } from "@/lib/usage/log";

/**
 * Preparing lessons ahead: an admin sends every missing lesson to Anthropic's Message Batches service,
 * which writes them within a few hours (usually under one) at half the normal price. Students then
 * never wait for a lesson to be written, and each lesson is paid for once.
 */

export const lessonId = (chapterId: string, lang: Lang) => `${chapterId}_${lang}`;
function parseId(customId: string): { chapterId: string; lang: Lang } | null {
  const at = customId.lastIndexOf("_");
  const chapterId = customId.slice(0, at);
  const lang = customId.slice(at + 1);
  return at > 0 && isLang(lang) ? { chapterId, lang } : null;
}

/** Runs `fn` over `items`, a few at a time (reading study material can be slow). */
async function eachLimited<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

/** Sends the lessons to be written. Returns how many were sent, or a problem for the admin. */
export async function startPreparing(items: { chapterId: string; lang: Lang }[], by: string): Promise<{ sent: number } | { problem: string }> {
  const built = await eachLimited(items, 4, async ({ chapterId, lang }) => {
    const info = await chapterInfo(chapterId);
    if (!info) return null;
    const [materials, plans] = await Promise.all([
      chapterMaterials(chapterId, { activity: "material_read", paidFor: "admin", chapterId }),
      plansForChapter(chapterId, info.subject.id),
    ]);
    return {
      custom_id: lessonId(chapterId, lang),
      params: lessonRequest({ grade: info.grade, subject: info.subject, chapter: info.chapter, materials, plans }, lang),
    };
  });
  const requests = built.filter((r) => r !== null);
  if (!requests.length) return { sent: 0 };
  try {
    const batch = await getClient().messages.batches.create({ requests });
    const notes = await readBatches();
    const record: LessonBatch = { id: batch.id, tag: LESSON_TAG, created_at: new Date().toISOString(), count: requests.length, by, items: requests.map((r) => r.custom_id) };
    await writeBatches({ ...notes, pending: [...notes.pending, record] });
    return { sent: requests.length };
  } catch (err) {
    console.error("starting the lesson batch failed", err);
    return { problem: aiProblemForAdmin(err) };
  }
}

export type PreparingStatus = {
  pending: (LessonBatch & { done: number })[];
  last?: BatchSummary;
  /** Chapters (as "chapterId_lang") already on their way, so they aren't sent twice. */
  queued: Set<string>;
  /** Lessons saved by this check (from batches that had just finished). */
  savedNow: number;
};

/**
 * Checks the batches still being written, saves the lessons of any that have finished, and says what's left.
 * Called each time the Tutors tab opens.
 */
export async function collectPrepared(): Promise<PreparingStatus> {
  const notes = await readBatches();
  if (!notes.pending.length) return { pending: [], last: notes.last, queued: new Set(), savedNow: 0 };

  const client = getClient();
  const db = createServiceClient();
  const stillPending: (LessonBatch & { done: number })[] = [];
  const queued = new Set<string>();
  let last = notes.last;
  let changed = false;
  let savedNow = 0;

  for (const record of notes.pending) {
    try {
      const batch = await client.messages.batches.retrieve(record.id);
      if (batch.processing_status !== "ended") {
        const c = batch.request_counts;
        stillPending.push({ ...record, done: c.succeeded + c.errored + c.canceled + c.expired });
        for (const id of record.items ?? []) queued.add(id);
        continue;
      }
      let saved = 0;
      let failed = 0;
      const failedItems: string[] = [];
      for await (const r of await client.messages.batches.results(record.id)) {
        const where = parseId(r.custom_id);
        const message = r.result.type === "succeeded" ? r.result.message : null;
        if (message && where)
          await logClaude(message, { activity: "lesson_batch", paidFor: "admin", chapterId: where.chapterId, lang: where.lang }, { batch: true, ref: `${record.id}/${r.custom_id}` });
        const body = message?.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
        if (!where || !message || message.stop_reason === "refusal" || !body || record.tag !== LESSON_TAG) {
          failed++;
          failedItems.push(r.custom_id);
          continue;
        }
        const { error } = await db.from("lessons").upsert({ chapter_id: where.chapterId, lang: where.lang, body, model: LESSON_TAG, speech_units: true });
        if (error) {
          console.error("saving a prepared lesson failed", error);
          failed++;
          failedItems.push(r.custom_id);
        } else saved++;
      }
      last = { finished_at: new Date().toISOString(), saved, failed, failed_items: failedItems };
      savedNow += saved;
      changed = true;
    } catch (err) {
      console.error("checking a lesson batch failed", record.id, err);
      // Keep it for next time, unless Anthropic no longer knows it (results are kept for 29 days).
      const gone = err instanceof Error && "status" in err && (err as { status?: number }).status === 404;
      if (gone) changed = true;
      else {
        stillPending.push({ ...record, done: 0 });
        for (const id of record.items ?? []) queued.add(id);
      }
    }
  }
  if (changed) {
    const pending = notes.pending.filter((r) => stillPending.some((p) => p.id === r.id));
    await writeBatches({ pending, last });
  }
  return { pending: stillPending, last, queued, savedNow };
}
