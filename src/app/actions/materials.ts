"use server";

import { revalidatePath } from "next/cache";
import { chapterNumberLabel } from "@/lib/chapter-label";
import { getChapter, getSubject } from "@/lib/curriculum";
import { createClient, getProfile } from "@/lib/supabase/server";
import { createServiceClient, isServiceConfigured } from "@/lib/supabase/admin";

const MAX_BYTES = 50 * 1024 * 1024;

type Upload = { gradeId: string; chapterId: string; fileName: string; size: number };

/** Checks that the chapter exists and belongs to the chosen grade. */
async function checkPlace(gradeId: string, chapterId: string) {
  if (!gradeId) return "Choose a grade first.";
  const found = await getChapter(chapterId);
  if (!found) return "Choose a subject and chapter.";
  if (found.subject.grade_id !== gradeId) return "That chapter isn't in the chosen grade. Pick the grade, then its subject and chapter.";
  return null;
}
export type UploadTicket = { path: string; token: string } | { error: string };

export type NewChapter = { part: number | null; number: number; title_en: string; title_te: string };

/**
 * Step 0 of an upload: use the chosen chapter, or add the new chapter to the subject first.
 * A new chapter can't reuse the number of one the subject already has.
 */
export async function prepareChapter(input: {
  gradeId: string;
  subjectId: string;
  chapterId?: string;
  newChapter?: NewChapter;
}): Promise<{ chapterId: string } | { error: string }> {
  const me = await getProfile();
  if (me?.role !== "admin") return { error: "Only admins can upload." };
  const subject = await getSubject(input.subjectId);
  if (!subject || subject.grade_id !== input.gradeId) return { error: "Pick the grade, then one of its subjects." };

  if (!input.newChapter) {
    if (!subject.chapters.some((c) => c.id === input.chapterId)) return { error: "Pick a chapter, or choose \"New chapter\"." };
    return { chapterId: input.chapterId! };
  }

  const n = input.newChapter;
  const part = n.part && n.part > 0 && n.part <= 9 ? Math.trunc(n.part) : null;
  const number = Math.trunc(n.number);
  const title_en = n.title_en.trim().slice(0, 200);
  if (!Number.isFinite(number) || number < 0 || number > 999) return { error: "Enter the chapter number." };
  if (!title_en) return { error: "Enter the chapter name." };
  const same = subject.chapters.find((c) => (c.part ?? null) === part && c.number === number);
  if (same) return { error: `${chapterNumberLabel(same)} already exists ("${same.title_en}"). Pick it from the chapter list instead.` };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("chapters")
    .insert({ subject_id: subject.id, part, number, title_en, title_te: n.title_te.trim().slice(0, 200) })
    .select("id")
    .single();
  if (error || !data) {
    console.error("prepareChapter insert failed", error);
    return { error: "Couldn't add the chapter. Please try again." };
  }
  revalidatePath("/", "layout");
  return { chapterId: data.id };
}

/** The largest file the "materials" storage area takes right now, in bytes (null when unknown or unlimited). */
async function bucketLimit(): Promise<number | null> {
  if (!isServiceConfigured) return null;
  try {
    const { data } = await createServiceClient().storage.getBucket("materials");
    const n = Number(data?.file_size_limit);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

/** Step 1 of an upload: an admin gets a one-time link to send the file straight to storage. */
export async function startUpload({ gradeId, chapterId, fileName, size }: Upload): Promise<UploadTicket> {
  const me = await getProfile();
  if (me?.role !== "admin") return { error: "Only admins can upload." };
  const wrong = await checkPlace(gradeId, chapterId);
  if (wrong) return { error: wrong };
  if (!size || size > MAX_BYTES) return { error: "Files can be up to 50 MB." };
  const limit = await bucketLimit();
  if (limit && size > limit) {
    const mb = (n: number) => `${Math.round(n / 1024 / 1024)} MB`;
    return {
      error: `This file is ${mb(size)}, but the storage area for chapter files only takes files up to ${mb(limit)} right now. The limit needs raising in Supabase first (see launch/raise-upload-limit.sql), or upload a smaller file.`,
    };
  }

  const safe = fileName.normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/-+/g, "-").slice(-80) || "file";
  // Files are filed by grade, then chapter.
  const path = `${gradeId}/${chapterId}/${crypto.randomUUID()}-${safe}`;
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("materials").createSignedUploadUrl(path);
  if (error || !data) {
    console.error("createSignedUploadUrl failed", error);
    return { error: "Couldn't start the upload. Please try again." };
  }
  return { path: data.path, token: data.token };
}

/** Step 2: after the file is stored, list it under its chapter. */
export async function saveMaterial(input: Upload & { title: string; path: string }): Promise<{ error?: string }> {
  const me = await getProfile();
  if (me?.role !== "admin") return { error: "Only admins can upload." };
  if (!input.path.startsWith(`${input.gradeId}/${input.chapterId}/`)) return { error: "Upload didn't match the grade and chapter." };
  const wrong = await checkPlace(input.gradeId, input.chapterId);
  if (wrong) return { error: wrong };
  const title = input.title.trim().slice(0, 200) || input.fileName;

  const supabase = await createClient();
  const { error } = await supabase.from("materials").insert({
    chapter_id: input.chapterId,
    title,
    file_path: input.path,
    file_name: input.fileName.slice(0, 200),
    file_size: input.size,
    uploaded_by: me.id,
  });
  if (error) {
    console.error("materials insert failed", error);
    await supabase.storage.from("materials").remove([input.path]);
    return { error: "Couldn't save the material. Please try again." };
  }
  revalidatePath("/", "layout");
  return {};
}

export async function renameMaterial(formData: FormData) {
  const me = await getProfile();
  if (me?.role !== "admin") return;
  const title = String(formData.get("title") ?? "").trim().slice(0, 200);
  if (!title) return;
  const supabase = await createClient();
  await supabase.from("materials").update({ title }).eq("id", String(formData.get("id")));
  revalidatePath("/", "layout");
}

export async function deleteMaterial(formData: FormData) {
  const me = await getProfile();
  if (me?.role !== "admin") return;
  const supabase = await createClient();
  const { data } = await supabase.from("materials").delete().eq("id", String(formData.get("id"))).select("file_path").single();
  if (data) await supabase.storage.from("materials").remove([data.file_path]);
  revalidatePath("/", "layout");
}

/**
 * Undo for "Add chapter and upload": when the file can't be uploaded, the chapter that was just added for it is
 * taken away again, so a chapter is never left saved without its file by mistake.
 * Only ever removes a chapter that has no files and no lessons, and was added in the last 10 minutes.
 */
export async function undoNewChapter(chapterId: string): Promise<{ undone: boolean }> {
  const me = await getProfile();
  if (me?.role !== "admin" || !/^[0-9a-f-]{36}$/i.test(chapterId)) return { undone: false };
  const supabase = await createClient();
  const [{ count: files }, { count: lessons }] = await Promise.all([
    supabase.from("materials").select("id", { count: "exact", head: true }).eq("chapter_id", chapterId),
    supabase.from("lessons").select("chapter_id", { count: "exact", head: true }).eq("chapter_id", chapterId),
  ]);
  if (files !== 0 || lessons !== 0) return { undone: false };
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data } = await supabase.from("chapters").delete().eq("id", chapterId).gte("created_at", since).select("id");
  revalidatePath("/", "layout");
  return { undone: !!data?.length };
}
