import "server-only";
import { canLearn, canListen } from "@/lib/access";
import { isAiConfigured, LESSON_TAG } from "@/lib/ai/client";
import { CHAPTER_COLS, GRADE_COLS, gradeLabel, SUBJECT_COLS, type Chapter, type Grade, type Subject } from "@/lib/curriculum";
import { createServiceClient, isServiceConfigured } from "@/lib/supabase/admin";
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

/** Like learner(), and also the Principal and Teachers, who may play lessons and voices (but not ask, take notes or save progress). */
export async function listener(): Promise<Profile | null> {
  const me = await getProfile();
  return me && canListen(me) ? me : null;
}

export async function activeTutors(): Promise<Tutor[]> {
  const supabase = await createClient();
  const query = (db: Pick<typeof supabase, "from">) =>
    db.from("tutors").select(TUTOR_COLUMNS).eq("active", true).order("position").order("name").returns<Tutor[]>();
  const { data, error } = await query(supabase);
  if (data?.length) return data;
  // Nothing came back for this login. Only signed-in learners call this, so read the switched-on tutors with the
  // server's own key instead, and log why, so a database rule or setting problem can be traced in Vercel's logs.
  if (!isServiceConfigured) {
    if (error) console.error("activeTutors failed", error);
    return [];
  }
  const { data: all, error: serviceError } = await query(createServiceClient());
  if (error || serviceError || all?.length) {
    console.error("activeTutors: the login's own read found no tutors", { error, serviceError, found: all?.length ?? 0 });
  }
  return all ?? [];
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
  if (data || !isServiceConfigured || !(await learner())) return data ?? null;
  // Same fallback as activeTutors: signed-in learners only, read with the server's key.
  const { data: viaServer } = await createServiceClient().from("tutors").select(TUTOR_COLUMNS).eq("id", id).maybeSingle<Tutor>();
  return viaServer ?? null;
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
  return (await savedLessonRow(chapterId, lang))?.body ?? null;
}

/** The saved lesson, and whether it is spoken in parts that end with each topic (lessons written since tutor breaks). */
export async function savedLessonRow(chapterId: string, lang: Lang): Promise<{ body: string; units: boolean } | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("lessons")
    .select("body, speech_units")
    .eq("chapter_id", chapterId)
    .eq("lang", lang)
    .eq("model", LESSON_TAG)
    .maybeSingle<{ body: string; speech_units: boolean | null }>();
  return data ? { body: data.body, units: data.speech_units === true } : null;
}
