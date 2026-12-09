import "server-only";
import { createClient } from "@/lib/supabase/server";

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
  name_en: string;
  name_te: string;
  book: string;
  icon: string;
  position: number;
};

export type SubjectWithChapters = Subject & { chapters: Chapter[] };

const SUBJECT_COLS = "id, name_en, name_te, book, icon, position";
const CHAPTER_COLS = "id, subject_id, part, number, title_en, title_te";

const byChapterOrder = (a: Chapter, b: Chapter) =>
  (a.part ?? 0) - (b.part ?? 0) || a.number - b.number || a.title_en.localeCompare(b.title_en);

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

/** All subjects in order, each with its chapters in order. */
export async function getCurriculum(): Promise<SubjectWithChapters[]> {
  const supabase = await createClient();
  const [{ data: subjects }, { data: chapters }] = await Promise.all([
    supabase.from("subjects").select(SUBJECT_COLS).order("position").order("name_en").returns<Subject[]>(),
    supabase.from("chapters").select(CHAPTER_COLS).returns<Chapter[]>(),
  ]);
  return (subjects ?? []).map((s) => ({
    ...s,
    chapters: (chapters ?? []).filter((c) => c.subject_id === s.id).sort(byChapterOrder),
  }));
}

export async function getSubject(id: string): Promise<SubjectWithChapters | null> {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const [{ data: subject }, { data: chapters }] = await Promise.all([
    supabase.from("subjects").select(SUBJECT_COLS).eq("id", id).maybeSingle<Subject>(),
    supabase.from("chapters").select(CHAPTER_COLS).eq("subject_id", id).returns<Chapter[]>(),
  ]);
  return subject ? { ...subject, chapters: (chapters ?? []).sort(byChapterOrder) } : null;
}

export async function getChapter(id: string): Promise<{ subject: Subject; chapter: Chapter } | null> {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data: chapter } = await supabase.from("chapters").select(CHAPTER_COLS).eq("id", id).maybeSingle<Chapter>();
  if (!chapter) return null;
  const { data: subject } = await supabase.from("subjects").select(SUBJECT_COLS).eq("id", chapter.subject_id).maybeSingle<Subject>();
  return subject ? { subject, chapter } : null;
}
