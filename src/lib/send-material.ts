import { createClient } from "@supabase/supabase-js";
import { createBrowserClient } from "@supabase/ssr";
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

/** A short technical note on what went wrong, shown in small print so the cause can be found quickly. */
function why(e: unknown): string {
  if (!e) return "unknown";
  if (typeof e === "object") {
    const o = e as { message?: unknown; status?: unknown; statusCode?: unknown; name?: unknown };
    const code = o.statusCode ?? o.status;
    return [o.message ?? o.name ?? "unknown", code ? `(${code})` : ""].join(" ").trim();
  }
  return String(e);
}

/**
 * Sends the file straight to storage and lists it under its chapter.
 * First with a one-time upload link; if that is refused, once more as the signed-in admin.
 */
export async function sendFile(input: { gradeId: string; chapterId: string; file: File; title: string }): Promise<{ error?: string }> {
  const { gradeId, chapterId, file } = input;
  const meta = { gradeId, chapterId, fileName: file.name, size: file.size };
  let ticket;
  try {
    ticket = await startUpload(meta);
  } catch (e) {
    return { error: `Couldn't start the upload. Reload the page and try again. (Details: ${why(e)})` };
  }
  if ("error" in ticket) return { error: ticket.error };
  const contentType = file.type || "application/octet-stream";

  const problems: string[] = [];
  let stored = false;
  try {
    const storage = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } }).storage;
    const { error } = await storage.from("materials").uploadToSignedUrl(ticket.path, ticket.token, file, { contentType });
    if (error) problems.push(`link: ${why(error)}`);
    else stored = true;
  } catch (e) {
    problems.push(`link: ${why(e)}`);
  }
  if (!stored) {
    // Second try: the same upload, sent with the admin's own login.
    try {
      const { error } = await createBrowserClient(supabaseUrl, supabaseKey)
        .storage.from("materials")
        .upload(ticket.path, file, { contentType });
      if (error) problems.push(`login: ${why(error)}`);
      else stored = true;
    } catch (e) {
      problems.push(`login: ${why(e)}`);
    }
  }
  if (!stored) {
    console.error("Upload failed", problems);
    if (problems.some((p) => p.includes("(413)")))
      return {
        error: `This file (${(file.size / 1024 / 1024).toFixed(1)} MB) is bigger than the storage area for chapter files takes right now. The limit needs raising in Supabase first, or upload a smaller file. (Details: ${problems.join("; ")})`,
      };
    return { error: `The file didn't upload. Please try again. If it keeps happening, send us a screenshot of this message. (Details: ${problems.join("; ")})` };
  }

  try {
    const saved = await saveMaterial({ ...meta, title: input.title || file.name, path: ticket.path });
    return saved.error ? { error: saved.error } : {};
  } catch (e) {
    return { error: `The file was sent but couldn't be listed under the chapter. Please try again. (Details: ${why(e)})` };
  }
}
