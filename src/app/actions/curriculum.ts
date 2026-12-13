"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getProfile } from "@/lib/supabase/server";

const text = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);
const int = (fd: FormData, key: string) => {
  const n = Number.parseInt(String(fd.get(key) ?? ""), 10);
  return Number.isFinite(n) ? n : null;
};

function done(path: string, message?: string): never {
  revalidatePath("/", "layout");
  redirect(message ? `${path}${path.includes("?") ? "&" : "?"}msg=${encodeURIComponent(message)}` : path);
}

async function adminClient() {
  const me = await getProfile();
  if (me?.role !== "admin") redirect("/");
  return createClient();
}

const HOME = "/admin/curriculum";
const gradePage = (gradeId: string) => (gradeId ? `${HOME}?grade=${gradeId}` : HOME);

/** Adds a grade, or edits it when an id is given. */
export async function saveGrade(fd: FormData) {
  const supabase = await adminClient();
  const id = text(fd, "id", 36);
  const row = { name: text(fd, "name", 50), board: text(fd, "board", 100), position: int(fd, "position") ?? 0 };
  if (!row.name) done(gradePage(id), "The grade name can't be empty.");
  const { data, error } = id
    ? await supabase.from("grades").update(row).eq("id", id).select("id").single()
    : await supabase.from("grades").insert(row).select("id").single();
  if (error) console.error("saveGrade failed", error);
  done(gradePage(data?.id ?? id), error ? "Couldn't save the grade. Please try again." : `Saved "${row.name}".`);
}

export async function deleteGrade(fd: FormData) {
  const supabase = await adminClient();
  const id = text(fd, "id", 36);
  const { error } = await supabase.from("grades").delete().eq("id", id);
  if (error) done(gradePage(id), "This grade still has subjects. Delete or move its subjects first.");
  done(HOME, "Grade deleted.");
}

/** Adds a subject to a grade, or edits it when an id is given. */
export async function saveSubject(fd: FormData) {
  const supabase = await adminClient();
  const id = text(fd, "id", 36);
  const gradeId = text(fd, "grade_id", 36);
  const back = gradePage(gradeId);
  if (!gradeId) done(back, "Choose a grade for the subject.");
  const row = {
    grade_id: gradeId,
    name_en: text(fd, "name_en", 100),
    name_te: text(fd, "name_te", 100),
    book: text(fd, "book", 200),
    icon: text(fd, "icon", 8),
    position: int(fd, "position") ?? 0,
  };
  if (!row.name_en) done(back, "The English name can't be empty.");
  const { error } = id
    ? await supabase.from("subjects").update(row).eq("id", id)
    : await supabase.from("subjects").insert(row);
  if (error) console.error("saveSubject failed", error);
  done(back, error ? "Couldn't save the subject. Please try again." : `Saved "${row.name_en}".`);
}

export async function deleteSubject(fd: FormData) {
  const supabase = await adminClient();
  const { error } = await supabase.from("subjects").delete().eq("id", text(fd, "id", 36));
  done(
    gradePage(text(fd, "grade_id", 36)),
    error ? "This subject still has study materials. Delete its files first, then the subject." : "Subject deleted.",
  );
}

/** Adds a chapter, or edits it when an id is given. */
export async function saveChapter(fd: FormData) {
  const supabase = await adminClient();
  const subjectId = text(fd, "subject_id", 36);
  const id = text(fd, "id", 36);
  const back = `/admin/curriculum/${subjectId}`;
  const part = int(fd, "part");
  const row = {
    subject_id: subjectId,
    part: part && part > 0 ? part : null,
    number: int(fd, "number") ?? 0,
    title_en: text(fd, "title_en", 200),
    title_te: text(fd, "title_te", 200),
    // Only forms that show the teaching plan box change it.
    ...(fd.has("teaching_plan") ? { teaching_plan: text(fd, "teaching_plan", 20000) } : {}),
  };
  if (!row.title_en) done(back, "The English title can't be empty.");
  const { error } = id
    ? await supabase.from("chapters").update(row).eq("id", id)
    : await supabase.from("chapters").insert(row);
  if (error) console.error("saveChapter failed", error);
  done(back, error ? "Couldn't save the chapter. Please try again." : `Saved "${row.title_en}".`);
}

export async function deleteChapter(fd: FormData) {
  const supabase = await adminClient();
  const back = `/admin/curriculum/${text(fd, "subject_id", 36)}`;
  const { error } = await supabase.from("chapters").delete().eq("id", text(fd, "id", 36));
  done(back, error ? "This chapter still has study materials. Delete its files first." : "Chapter deleted.");
}
