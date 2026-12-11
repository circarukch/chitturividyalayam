"use server";

import { revalidatePath } from "next/cache";
import { getChapter } from "@/lib/curriculum";
import { createClient, getProfile } from "@/lib/supabase/server";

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

/** Step 1 of an upload: an admin gets a one-time link to send the file straight to storage. */
export async function startUpload({ gradeId, chapterId, fileName, size }: Upload): Promise<UploadTicket> {
  const me = await getProfile();
  if (me?.role !== "admin") return { error: "Only admins can upload." };
  const wrong = await checkPlace(gradeId, chapterId);
  if (wrong) return { error: wrong };
  if (!size || size > MAX_BYTES) return { error: "Files can be up to 50 MB." };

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
