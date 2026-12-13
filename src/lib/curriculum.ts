import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Grade = {
  id: string;
  name: string;
  board: string;
  position: number;
};

export type Chapter = {
  id: string;
  subject_id: string;
  part: number | null;
  number: number;
  title_en: string;
  title_te: string;
};

export type Subject = {
  id: string;
  grade_id: string;
  name_en: string;
  name_te: string;
  book: string;
  icon: string;
  position: number;
};

export type SubjectWithChapters = Subject & { chapters: Chapter[] };
export type GradeWithSubjects = Grade & { subjects: SubjectWithChapters[] };

export const GRADE_COLS = "id, name, board, position";
export const SUBJECT_COLS = "id, grade_id, name_en, name_te, book, icon, position";
export const CHAPTER_COLS = "id, subject_id, part, number, title_en, title_te";
/** The school's own notes on what the tutor should teach in a chapter. Read only where the tutor or an admin needs it. */
export const TEACHING_PLAN_COL = "teaching_plan";

const byChapterOrder = (a: Chapter, b: Chapter) =>
  (a.part ?? 0) - (b.part ?? 0) || a.number - b.number || a.title_en.localeCompare(b.title_en);

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

/** Every grade in order, each with its subjects in order, each with its chapters in order. */
export async function getCurriculum(): Promise<GradeWithSubjects[]> {
  const supabase = await createClient();
  const [{ data: grades }, { data: subjects }, { data: chapters }] = await Promise.all([
    supabase.from("grades").select(GRADE_COLS).order("position").order("name").returns<Grade[]>(),
    supabase.from("subjects").select(SUBJECT_COLS).order("position").order("name_en").returns<Subject[]>(),
    supabase.from("chapters").select(CHAPTER_COLS).returns<Chapter[]>(),
  ]);
  return (grades ?? []).map((g) => ({
    ...g,
    subjects: (subjects ?? [])
      .filter((s) => s.grade_id === g.id)
      .map((s) => ({ ...s, chapters: (chapters ?? []).filter((c) => c.subject_id === s.id).sort(byChapterOrder) })),
  }));
}

/** A subject with its grade and chapters. Asked once per request (the page title reuses it). */
export const getSubject = cache(async (id: string): Promise<(SubjectWithChapters & { grade: Grade }) | null> => {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  // Both at once: the subject (with its grade) and its chapters.
  const [{ data: subject }, { data: chapters }] = await Promise.all([
    supabase
      .from("subjects")
      .select(`${SUBJECT_COLS}, grade:grades(${GRADE_COLS})`)
      .eq("id", id)
      .maybeSingle<Subject & { grade: Grade | null }>(),
    supabase.from("chapters").select(CHAPTER_COLS).eq("subject_id", id).returns<Chapter[]>(),
  ]);
  if (!subject?.grade) return null;
  return { ...subject, grade: subject.grade, chapters: (chapters ?? []).sort(byChapterOrder) };
});

/** A chapter with its subject, in one question to the database. */
export const getChapter = cache(async (id: string): Promise<{ subject: Subject; chapter: Chapter } | null> => {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("chapters")
    .select(`${CHAPTER_COLS}, subject:subjects(${SUBJECT_COLS})`)
    .eq("id", id)
    .maybeSingle<Chapter & { subject: Subject | null }>();
  if (!data?.subject) return null;
  const { subject, ...chapter } = data;
  return { subject, chapter };
});

/** "Grade 8 · CBSE · NCERT" */
export const gradeLabel = (g: Grade) => (g.board ? `${g.name} · ${g.board}` : g.name);

/** One grade with its subjects and their chapters, or null. */
export async function getGrade(id: string): Promise<GradeWithSubjects | null> {
  if (!isUuid(id)) return null;
  return (await getCurriculumOnce()).find((g) => g.id === id) ?? null;
}

/** The whole curriculum, asked for once per request (the page title reuses it). */
const getCurriculumOnce = cache(getCurriculum);
