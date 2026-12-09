"use server";

import { revalidatePath } from "next/cache";
import { getChapter } from "@/data/curriculum";
import { createClient, getProfile } from "@/lib/supabase/server";

const MAX_BYTES = 50 * 1024 * 1024;

type Upload = { subject: string; chapter: string; fileName: string; size: number };
export type UploadTicket = { path: string; token: string } | { error: string };

/** Step 1 of an upload: an admin gets a one-time link to send the file straight to storage. */
export async function startUpload({ subject, chapter, fileName, size }: Upload): Promise<UploadTicket> {
  const me = await getProfile();
  if (me?.role !== "admin") return { error: "Only admins can upload." };
  if (!getChapter(subject, chapter)) return { error: "Choose a subject and chapter." };
  if (!size || size > MAX_BYTES) return { error: "Files can be up to 50 MB." };

  const safe = fileName.normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/-+/g, "-").slice(-80) || "file";
  const path = `${subject}/${chapter}/${crypto.randomUUID()}-${safe}`;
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
  if (!getChapter(input.subject, input.chapter)) return { error: "Choose a subject and chapter." };
  if (!input.path.startsWith(`${input.subject}/${input.chapter}/`)) return { error: "Upload didn't match the chapter." };
  const title = input.title.trim().slice(0, 200) || input.fileName;

  const supabase = await createClient();
  const { error } = await supabase.from("materials").insert({
    subject: input.subject,
    chapter: input.chapter,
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
  revalidatePath("/admin/materials");
  revalidatePath(`/learn/${input.subject}`, "layout");
  return {};
}

export async function deleteMaterial(formData: FormData) {
  const me = await getProfile();
  if (me?.role !== "admin") return;
  const id = String(formData.get("id"));
  const supabase = await createClient();
  const { data } = await supabase.from("materials").delete().eq("id", id).select("file_path, subject").single();
  if (data) {
    await supabase.storage.from("materials").remove([data.file_path]);
    revalidatePath(`/learn/${data.subject}`, "layout");
  }
  revalidatePath("/admin/materials");
}
