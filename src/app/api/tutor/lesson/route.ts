import { streamLesson } from "@/lib/ai/tutor";
import { LESSON_TAG } from "@/lib/ai/client";
import { streamToResponse } from "@/lib/ai/stream-response";
import { chapterMaterials } from "@/lib/material-text";
import { createServiceClient } from "@/lib/supabase/admin";
import { chapterInfo, json, listener, savedLesson, tutorReady } from "@/lib/tutor-server";
import { isLang } from "@/lib/tutors";
import { plansForChapter } from "@/lib/teaching-plans";
import { payer } from "@/lib/usage/log";

// Writing a long lesson the first time can take a few minutes.
export const maxDuration = 300;

/** Lessons being written right now on this server, so two students don't pay for the same one. */
const writing = new Map<string, Promise<void>>();

/** The chapter's lesson: the saved one, or a new one streamed as it is written (then saved). */
export async function POST(request: Request) {
  const me = await listener();
  if (!me) return json({ error: "login-required" }, 401);
  const { chapterId, lang } = (await request.json().catch(() => ({}))) as { chapterId?: string; lang?: string };
  if (typeof chapterId !== "string" || !isLang(lang)) return json({ error: "bad-request" }, 400);

  const info = await chapterInfo(chapterId);
  if (!info) return json({ error: "not-found" }, 404);

  const key = `${chapterId}:${lang}`;
  await writing.get(key);
  const saved = await savedLesson(chapterId, lang);
  if (saved) return new Response(saved, { headers: { "Content-Type": "text/plain; charset=utf-8", "X-Lesson": "saved" } });
  if (!tutorReady) return json({ error: "not-configured" }, 503);

  const [materials, plans] = await Promise.all([
    chapterMaterials(chapterId, { activity: "material_read", paidFor: "admin", userId: me.id, chapterId }),
    plansForChapter(chapterId, info.subject.id),
  ]);
  const stream = streamLesson({ grade: info.grade, subject: info.subject, chapter: info.chapter, materials, plans }, lang);
  let finish = () => {};
  writing.set(key, new Promise<void>((r) => (finish = r)));
  stream.finalMessage().catch(() => {}).finally(() => {
    writing.delete(key);
    finish();
  });

  return streamToResponse(
    stream,
    async (body) => {
      const { error } = await createServiceClient()
        .from("lessons")
        .upsert({ chapter_id: chapterId, lang, body, model: LESSON_TAG, speech_units: true });
      if (error) console.error("saving lesson failed", error);
    },
    { "X-Lesson": "new", "X-Materials": String(materials.length) },
    { activity: "lesson", paidFor: payer(me), userId: me.id, chapterId, lang },
  );
}
