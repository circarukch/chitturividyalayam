import { streamAnswer } from "@/lib/ai/tutor";
import { checkQuestion, safeReply } from "@/lib/ai/safety";
import { streamToResponse } from "@/lib/ai/stream-response";
import { chapterMaterials } from "@/lib/material-text";
import { createServiceClient } from "@/lib/supabase/admin";
import { chapterInfo, getTutor, json, learner, savedLesson, tutorReady } from "@/lib/tutor-server";
import { isLang } from "@/lib/tutors";

export const maxDuration = 120;

/** How many questions a student can ask in a day (admins aren't limited). */
const DAILY_QUESTIONS = 40;

export async function POST(request: Request) {
  const me = await learner();
  if (!me) return json({ error: "login-required" }, 401);
  if (!tutorReady) return json({ error: "not-configured" }, 503);
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const { chapterId, lang, tutorId } = body;
  const question = typeof body.question === "string" ? body.question.trim().slice(0, 1000) : "";
  if (typeof chapterId !== "string" || typeof tutorId !== "string" || !isLang(lang) || !question)
    return json({ error: "bad-request" }, 400);

  const [info, tutor, lesson] = await Promise.all([chapterInfo(chapterId), getTutor(tutorId), savedLesson(chapterId, lang)]);
  if (!info || !tutor || !lesson) return json({ error: "not-found" }, 404);

  const db = createServiceClient();
  if (me.role !== "admin") {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count } = await db
      .from("tutor_questions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", me.id)
      .gte("created_at", since);
    if ((count ?? 0) >= DAILY_QUESTIONS) return json({ error: "daily-limit" }, 429);
  }

  // Students are children: screen the question first. Unsafe or worrying questions get a fixed,
  // safe reply (never a generated one), and admins see them flagged on the Tutors tab.
  const flag = await checkQuestion(question);
  const fixed = flag === "unsafe" || flag === "distress" ? safeReply(flag, lang) : null;

  const { data: row, error } = await db
    .from("tutor_questions")
    .insert({ user_id: me.id, chapter_id: chapterId, tutor_id: tutor.id, lang, question, flag, answer: fixed ?? "" })
    .select("id")
    .single<{ id: string }>();
  if (error || !row) {
    console.error("saving question failed", error);
    return json({ error: "failed" }, 500);
  }
  if (fixed) {
    return new Response(fixed, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Question-Id": row.id },
    });
  }

  const materials = await chapterMaterials(chapterId);
  const stream = streamAnswer({ grade: info.grade, subject: info.subject, chapter: info.chapter, materials }, lang, tutor, lesson, question);
  return streamToResponse(
    stream,
    async (answer) => {
      const { error: e } = await db.from("tutor_questions").update({ answer }).eq("id", row.id);
      if (e) console.error("saving answer failed", e);
    },
    { "X-Question-Id": row.id },
  );
}
