import "server-only";
import { canLearn } from "@/lib/access";
import { isAiConfigured, LESSON_TAG } from "@/lib/ai/client";
import { CHAPTER_COLS, GRADE_COLS, gradeLabel, SUBJECT_COLS, type Chapter, type Grade, type Subject } from "@/lib/curriculum";
import { isServiceConfigured } from "@/lib/supabase/admin";
import { createClient, getProfile, type Profile } from "@/lib/supabase/server";
import { isVoiceConfigured } from "@/lib/tts";
import { TUTOR_COLUMNS, type Lang, type Tutor } from "@/lib/tutors";

export const setup = {
  ai: isAiConfigured,
  voice: isVoiceConfigured,
  storage: isServiceConfigured,
};
export const tutorReady = setup.ai && setup.storage;

export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** The signed-in admin or approved student, or null. */
export async function learner(): Promise<Profile | null> {
  const me = await getProfile();
  return me && canLearn(me) ? me : null;
}

export async function activeTutors(): Promise<Tutor[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("tutors")
    .select(TUTOR_COLUMNS)
    .eq("active", true)
    .order("position")
    .order("name")
    .returns<Tutor[]>();
  return data ?? [];
}

/** The tutor this student picked, or the first tutor when they haven't picked one (or it was removed). */
export async function myTutor(me: Profile): Promise<{ tutor: Tutor | null; chosen: boolean; tutors: Tutor[] }> {
  const supabase = await createClient();
  const [tutors, { data }] = await Promise.all([
    activeTutors(),
    supabase.from("profiles").select("tutor_id").eq("id", me.id).maybeSingle<{ tutor_id: string | null }>(),
  ]);
  const picked = tutors.find((t) => t.id === data?.tutor_id);
  return { tutor: picked ?? tutors[0] ?? null, chosen: Boolean(picked), tutors };
}

export async function getTutor(id: string): Promise<Tutor | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("tutors").select(TUTOR_COLUMNS).eq("id", id).maybeSingle<Tutor>();
  return data ?? null;
}

/** A chapter with its subject and grade, in one question to the database. */
export async function chapterInfo(chapterId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(chapterId)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("chapters")
    .select(`${CHAPTER_COLS}, subject:subjects(${SUBJECT_COLS}, grade:grades(${GRADE_COLS}))`)
    .eq("id", chapterId)
    .maybeSingle<Chapter & { subject: (Subject & { grade: Grade | null }) | null }>();
  if (!data?.subject) return null;
  const { subject: withGrade, ...chapter } = data;
  const { grade, ...subject } = withGrade;
  return { chapter, subject, grade: grade ? gradeLabel(grade) : "" };
}

export async function savedLesson(chapterId: string, lang: Lang): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("lessons")
    .select("body")
    .eq("chapter_id", chapterId)
    .eq("lang", lang)
    .eq("model", LESSON_TAG)
    .maybeSingle<{ body: string }>();
  return data?.body ?? null;
}
