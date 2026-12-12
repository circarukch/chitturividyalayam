/**
 * Turns a written lesson (Markdown) into short pieces of plain text a voice can read.
 * Shared by the server (which records each piece) and the browser (which plays them in order),
 * so both always agree on how many pieces there are.
 */

/** Sarvam accepts up to 2,500 characters a request; smaller pieces start playing sooner. */
const MAX_PIECE = 1200;

const SYMBOLS: [RegExp, string][] = [
  [/×/g, " times "],
  [/÷/g, " divided by "],
  [/≠/g, " is not equal to "],
  [/≤/g, " is less than or equal to "],
  [/≥/g, " is greater than or equal to "],
  [/√/g, " square root of "],
  [/²/g, " squared"],
  [/³/g, " cubed"],
  [/π/g, " pi "],
  [/°/g, " degrees"],
  [/→/g, ", "],
  [/([\w)])\s*\^\s*(\w+)/g, "$1 to the power $2"],
  [/(\d)\s*\/\s*(\d)/g, "$1 by $2"],
  [/\s=\s/g, " equals "],
  [/\s\+\s/g, " plus "],
  [/\s[-−]\s(?=\d)/g, " minus "],
  [/\s<\s/g, " is less than "],
  [/\s>\s/g, " is greater than "],
];

function speakable(markdown: string) {
  let t = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^[ \t]*\|?[ \t]*:?-{2,}.*$/gm, "")
    .replace(/\|/g, ", ")
    .replace(/^#{1,6}[ \t]*(.+)$/gm, "$1.")
    .replace(/^[ \t]*>[ \t]?/gm, "")
    // List items become sentences, so the voice pauses between them.
    .replace(/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+(.*?)[ \t]*$/gm, (_, item: string) => `${item}${/[.!?:;।]$/.test(item) ? "" : "."}\n\n`)
    .replace(/[*_`~]+/g, "")
    .replace(/\$+/g, "")
    .replace(/^-{3,}$/gm, "");
  for (const [re, word] of SYMBOLS) t = t.replace(re, word);
  return t
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, " ").replace(/\.{2,}$/, ".").replace(/\s{2,}/g, " ").trim())
    .filter((p) => /[\p{L}\p{N}]/u.test(p));
}

function splitLong(p: string): string[] {
  if (p.length <= MAX_PIECE) return [p];
  const sentences = p.match(/[^.!?।]+[.!?।]+["')\]]*\s*|[^.!?।]+$/g) ?? [p];
  const out: string[] = [];
  let cur = "";
  for (const s of sentences) {
    if ((cur + s).length > MAX_PIECE && cur) {
      out.push(cur.trim());
      cur = "";
    }
    if (s.length > MAX_PIECE) {
      // A very long sentence: break it at a comma or space, never in the middle of a word.
      let rest = s;
      while (rest.length > MAX_PIECE) {
        const head = rest.slice(0, MAX_PIECE);
        const comma = Math.max(head.lastIndexOf(", "), head.lastIndexOf("; "));
        const space = head.lastIndexOf(" ");
        const cut = comma > MAX_PIECE / 2 ? comma + 1 : space > 0 ? space : MAX_PIECE;
        out.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut);
      }
      cur += rest;
    } else cur += s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** A "Think" question the tutor asks mid-lesson, e.g. "> **Think:** Why is 16 a square number?" */
const THINK = /^(?:Think|ఆలోచించండి|सोचिए)\s*:/;

/** True when a piece ends with a question for the student, so the player stops and lets them think. */
export const endsWithThink = (piece: string) => THINK.test(piece.slice(piece.lastIndexOf("\u2063") + 1));

/**
 * The pieces to record, in order: paragraphs joined up to about MAX_PIECE characters.
 * A piece always ends right after a "Think" question, so the lesson can pause there like a class does.
 * Paragraphs inside a piece are joined with an invisible separator (U+2063) that the voice ignores.
 */
export function speechPieces(markdown: string): string[] {
  const pieces: string[] = [];
  let cur = "";
  for (const para of speakable(markdown).flatMap(splitLong)) {
    if (cur && (cur + " " + para).length > MAX_PIECE) {
      pieces.push(cur);
      cur = para;
    } else cur = cur ? `${cur} \u2063${para}` : para;
    if (THINK.test(para)) {
      pieces.push(cur);
      cur = "";
    }
  }
  if (cur) pieces.push(cur);
  return pieces;
}

/** The text of a piece for showing on screen. */
export const pieceText = (piece: string) => piece.replace(/\u2063/g, "");

/** The text of a piece for the voice: a line break between paragraphs, which Sarvam reads as a longer pause. */
export const pieceSpeech = (piece: string) => piece.replace(/\s*\u2063/g, "\n");

/**
 * Bumped whenever the way recordings are made changes (voice settings, text clean-up), so every lesson is
 * recorded again in the new way instead of mixing old and new recordings in one lesson.
 */
export const VOICE_VERSION = "steady1";

/** The storage folder holding one voice's recordings of one saved lesson, a file per part. */
export const lessonAudioFolder = (chapterId: string, lang: string, body: string, voice: string) =>
  `lessons/${chapterId}/${lang}/${fingerprint(body)}/${voice}-${VOICE_VERSION}`;

/** Short, stable fingerprint of a text, used to name recorded speech so a changed text is re-recorded. */
export function fingerprint(text: string) {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
  }
  return h1.toString(36) + h2.toString(36);
}
