import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { json, learner } from "@/lib/tutor-server";
import { isLang } from "@/lib/tutors";

const UUID = /^[0-9a-f-]{36}$/i;

/**
 * Saves where a student is in a tutor's spoken lesson, so they can carry on from there later on any device.
 * Called while the lesson plays and when the page is closed (as a beacon, so the body may arrive as plain text).
 */
export async function POST(request: NextRequest) {
  const me = await learner();
  if (!me) return json({ error: "login-required" }, 401);
  let b: Record<string, unknown>;
  try {
    b = JSON.parse(await request.text());
  } catch {
    return json({ error: "bad-request" }, 400);
  }
  const { chapterId, tutorId, lang, fp, part, seconds, durations, finished } = b;
  if (
    typeof chapterId !== "string" ||
    !UUID.test(chapterId) ||
    typeof tutorId !== "string" ||
    !UUID.test(tutorId) ||
    !isLang(lang) ||
    typeof fp !== "string" ||
    fp.length > 40 ||
    !Number.isInteger(part) ||
    (part as number) < 0 ||
    (part as number) > 1000 ||
    typeof seconds !== "number" ||
    !Number.isFinite(seconds)
  )
    return json({ error: "bad-request" }, 400);
  const lengths = Array.isArray(durations)
    ? durations.slice(0, 1000).map((d) => (typeof d === "number" && Number.isFinite(d) && d > 0 && d < 3600 ? Math.round(d * 100) / 100 : 0))
    : [];

  const supabase = await createClient();
  const { error } = await supabase.from("lesson_progress").upsert({
    student_id: me.id,
    chapter_id: chapterId,
    tutor_id: tutorId,
    lang,
    lesson_fp: fp,
    part,
    seconds: Math.max(0, Math.min(3600, Math.round(seconds * 10) / 10)),
    durations: lengths,
    finished: finished === true,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    // Most likely the lesson_progress table hasn't been made yet; the browser still remembers the spot itself.
    console.error("lesson progress not saved", error.message);
    return json({ error: "not-saved" }, 500);
  }
  return json({ ok: true });
}
