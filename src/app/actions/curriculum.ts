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

/** Adds a subject, or edits it when an id is given. */
export async function saveSubject(fd: FormData) {
  const supabase = await adminClient();
  const id = text(fd, "id", 36);
  const row = {
    name_en: text(fd, "name_en", 100),
    name_te: text(fd, "name_te", 100),
    book: text(fd, "book", 200),
    icon: text(fd, "icon", 8) || "📘",
    position: int(fd, "position") ?? 0,
  };
  if (!row.name_en) done("/admin/curriculum", "The English name can't be empty.");
  const { error } = id
    ? await supabase.from("subjects").update(row).eq("id", id)
    : await supabase.from("subjects").insert(row);
  if (error) console.error("saveSubject failed", error);
  done("/admin/curriculum", error ? "Couldn't save the subject. Please try again." : `Saved "${row.name_en}".`);
}

export async function deleteSubject(fd: FormData) {
  const supabase = await adminClient();
  const { error } = await supabase.from("subjects").delete().eq("id", text(fd, "id", 36));
  done(
    "/admin/curriculum",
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
