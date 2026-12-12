import "server-only";
import { extractText, getDocumentProxy } from "unpdf";
import { FALLBACK, MODEL, getClient, isAiConfigured } from "@/lib/ai/client";
import { createServiceClient } from "@/lib/supabase/admin";
import { logClaude, type UsageContext } from "@/lib/usage/log";

/** A tutor reads at most this much material per chapter (about 40,000 words). */
export const MAX_MATERIAL_CHARS = 250_000;

type Row = { id: string; title: string; file_path: string; file_name: string; content_text: string | null };

/**
 * The text of every file uploaded for a chapter. Text is read out of each file the first time
 * a tutor needs it and saved, so later lessons don't read the file again.
 */
export async function chapterMaterials(chapterId: string, usage?: UsageContext): Promise<{ title: string; text: string }[]> {
  const db = createServiceClient();
  const { data } = await db
    .from("materials")
    .select("id, title, file_path, file_name, content_text")
    .eq("chapter_id", chapterId)
    .order("created_at")
    .returns<Row[]>();

  const out: { title: string; text: string }[] = [];
  let total = 0;
  for (const m of data ?? []) {
    let text = m.content_text;
    if (text == null) {
      text = await readFile(m, usage).catch((err) => {
        console.error("reading material failed", m.id, err);
        return null;
      });
      if (text != null) await db.from("materials").update({ content_text: text }).eq("id", m.id);
    }
    if (!text) continue;
    const room = MAX_MATERIAL_CHARS - total;
    if (room <= 0) break;
    out.push({ title: m.title, text: text.slice(0, room) });
    total += Math.min(text.length, room);
  }
  return out;
}

async function readFile(m: Row, usage?: UsageContext): Promise<string> {
  const ext = m.file_name.split(".").pop()?.toLowerCase() ?? "";
  const { data, error } = await createServiceClient().storage.from("materials").download(m.file_path);
  if (error || !data) throw error ?? new Error("download failed");
  const bytes = new Uint8Array(await data.arrayBuffer());
  if (ext === "pdf") return pdfToText(bytes, usage);
  if (["txt", "md"].includes(ext)) return new TextDecoder().decode(bytes);
  if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) return imageToText(bytes, ext, usage);
  return ""; // Word and PowerPoint files: not read yet. Upload a PDF copy for the tutor.
}

const TRANSCRIBE =
  "This is school study material. Write out all of its text faithfully, in its original language and script, as Markdown. Describe each diagram or picture in one line in square brackets. Output only the material.";

async function transcribe(source: { type: "document" | "image"; media: string; data: string }, usage?: UsageContext) {
  const stream = getClient().beta.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    output_config: { effort: "low" },
    betas: [...FALLBACK.betas],
    fallbacks: FALLBACK.fallbacks,
    messages: [
      {
        role: "user",
        content: [
          source.type === "document"
            ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: source.data } }
            : {
                type: "image",
                source: { type: "base64", media_type: source.media as "image/png", data: source.data },
              },
          { type: "text", text: TRANSCRIBE },
        ],
      },
    ],
  });
  const message = await stream.finalMessage();
  if (usage) await logClaude(message, usage);
  return message.content
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("")
    .trim();
}

async function imageToText(bytes: Uint8Array, ext: string, usage?: UsageContext) {
  if (!isAiConfigured) return "";
  const media = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
  return transcribe({ type: "image", media, data: Buffer.from(bytes).toString("base64") }, usage);
}

/**
 * The text of a PDF. Uses the PDF's own text first; scanned pages and some Telugu fonts
 * don't give usable text, so then Claude reads the pages instead.
 */
export async function pdfToText(bytes: Uint8Array, usage?: UsageContext): Promise<string> {
  let text = "";
  let pages = 1;
  try {
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const result = await extractText(pdf, { mergePages: true });
    text = result.text.trim();
    pages = result.totalPages || 1;
  } catch (err) {
    console.error("pdf text extraction failed", err);
  }
  if (looksUsable(text, pages) || !isAiConfigured) return text;
  // Claude reads PDFs up to 32 MB; bigger files keep whatever text the PDF gave.
  if (bytes.byteLength > 30 * 1024 * 1024) return text;
  return (await transcribe({ type: "document", media: "application/pdf", data: Buffer.from(bytes).toString("base64") }, usage)) || text;
}

function looksUsable(text: string, pages: number) {
  if (text.length < 200 * pages) return false;
  // Broken font mappings come out as runs of symbols and Latin letters with almost no vowels.
  const letters = text.match(/[\p{L}]/gu)?.length ?? 0;
  return letters / text.length > 0.5;
}
