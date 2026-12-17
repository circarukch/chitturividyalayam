import { createClient } from "@supabase/supabase-js";
import { saveMaterial, startUpload } from "@/app/actions/materials";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/config";

/** Used in the browser by the upload forms. */

export const MAX_FILE_MB = 50;
export const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.ppt,.pptx,application/pdf,image/*";
const ALLOWED = /\.(pdf|png|jpe?g|webp|docx?|pptx?)$/i;

/** Checks the chosen file BEFORE anything is saved. Returns a plain message when it can't be uploaded. */
export function checkFile(file: FormDataEntryValue | null): string | null {
  if (!(file instanceof File) || !file.size) return "Choose the file to upload.";
  if (file.size > MAX_FILE_MB * 1024 * 1024)
    return `This file is ${(file.size / 1024 / 1024).toFixed(0)} MB. Files can be up to ${MAX_FILE_MB} MB. Split it into smaller parts, or save a smaller PDF, and try again.`;
  if (!ALLOWED.test(file.name) && !file.type.startsWith("image/"))
    return "This kind of file can't be uploaded. Use a PDF, an image, a Word file or a PowerPoint file.";
  return null;
}

/** Sends the file straight to storage and lists it under its chapter. */
export async function sendFile(input: { gradeId: string; chapterId: string; file: File; title: string }): Promise<{ error?: string }> {
  const { gradeId, chapterId, file } = input;
  const meta = { gradeId, chapterId, fileName: file.name, size: file.size };
  const ticket = await startUpload(meta);
  if ("error" in ticket) return { error: ticket.error };
  const storage = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } }).storage;
  const { error } = await storage
    .from("materials")
    .uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type || "application/octet-stream" });
  if (error) return { error: "The file didn't upload. Check your connection and try again." };
  const saved = await saveMaterial({ ...meta, title: input.title || file.name, path: ticket.path });
  return saved.error ? { error: saved.error } : {};
}
