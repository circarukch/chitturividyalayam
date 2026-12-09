import "server-only";
import { extractText, getDocumentProxy } from "unpdf";
import { FALLBACK, MODEL, getClient, isAiConfigured } from "@/lib/ai/client";

/** Explanations and tests read at most this much of a chapter's material. */
export const MAX_MATERIAL_CHARS = 120_000;

/**
 * Gets the text of a PDF. Uses the PDF's own text first; scanned pages and some Telugu
 * fonts don't give usable text, so then Claude reads the pages instead.
 */
export async function pdfToText(bytes: Uint8Array): Promise<string> {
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

  if (looksUsable(text, pages) || !isAiConfigured) return text.slice(0, MAX_MATERIAL_CHARS);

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
          {
            type: "document",
            source: { type: "base64", media_type: "application/pdf", data: Buffer.from(bytes).toString("base64") },
          },
          {
            type: "text",
            text: "This is school study material. Write out all of its text faithfully, in its original language and script, as Markdown. Describe any diagram in one line in square brackets. Output only the material.",
          },
        ],
      },
    ],
  });
  const message = await stream.finalMessage();
  const transcribed = message.content
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("")
    .trim();
  return (transcribed || text).slice(0, MAX_MATERIAL_CHARS);
}

function looksUsable(text: string, pages: number) {
  if (text.length < 200 * pages) return false;
  // Broken font mappings come out as runs of symbols and Latin letters with almost no vowels.
  const letters = text.match(/[\p{L}]/gu)?.length ?? 0;
  return letters / text.length > 0.5;
}
