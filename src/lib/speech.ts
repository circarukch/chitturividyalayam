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

/** Marks the start of a heading while the text is cleaned up (only with `units`), so a new topic can be found; always removed again. */
const HEAD = "\u0001";

function speakable(markdown: string, units: boolean): { text: string; heading: boolean }[] {
  let t = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^[ \t]*\|?[ \t]*:?-{2,}.*$/gm, "")
    .replace(/\|/g, ", ")
    .replace(/^#{1,6}[ \t]*(.+)$/gm, units ? `\n\n${HEAD}$1.\n\n` : "$1.")
    .replace(/^[ \t]*>[ \t]?/gm, "")
    // List items become sentences, so the voice pauses between them.
    .replace(/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+(.*?)[ \t]*$/gm, (_, item: string) => `${item}${/[.!?:;।]$/.test(item) ? "" : "."}\n\n`)
    .replace(/[*_`~]+/g, "")
    .replace(/\$+/g, "")
    .replace(/^-{3,}$/gm, "");
  for (const [re, word] of SYMBOLS) t = t.replace(re, word);
  return t
    .split(/\n\s*\n/)
    .map((p) => {
      const heading = p.trimStart().startsWith(HEAD);
      const text = p.replaceAll(HEAD, "").replace(/\s*\n\s*/g, " ").replace(/\.{2,}$/, ".").replace(/\s{2,}/g, " ").trim();
      return { text, heading };
    })
    .filter((p) => /[\p{L}\p{N}]/u.test(p.text));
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
 *
 * With `units` (lessons written since tutor breaks came in), a piece also ends where a new topic (heading)
 * begins, so the tutor can give a short break exactly at the end of a topic. Lessons saved before that
 * are split as they always were, so their recordings and students' saved places stay right.
 */
export function speechPieces(markdown: string, units = false): string[] {
  return speechPiecesWithTopics(markdown, units).pieces;
}

/** The pieces, and for each piece whether it begins a new topic (only known with `units`). */
export function speechPiecesWithTopics(markdown: string, units = false): { pieces: string[]; topicStart: boolean[] } {
  const pieces: string[] = [];
  const topicStart: boolean[] = [];
  let cur = "";
  let curTopic = false;
  /** The current piece has more than headings in it. */
  let curBody = false;
  const push = () => {
    pieces.push(cur);
    topicStart.push(curTopic);
    cur = "";
    curTopic = false;
    curBody = false;
  };
  const paras = speakable(markdown, units).flatMap((p) => splitLong(p.text).map((text, i) => ({ text, heading: p.heading && i === 0 })));
  for (const { text: para, heading } of paras) {
    const topic = units && heading;
    // A heading straight after another (the lesson's title, then its first topic) stays in the same piece.
    if (topic && cur && curBody) push();
    else if (cur && (cur + " " + para).length > MAX_PIECE) push();
    if (topic && !cur) curTopic = true;
    cur = cur ? `${cur} \u2063${para}` : para;
    if (!topic) curBody = true;
    if (THINK.test(para)) push();
  }
  if (cur) push();
  return { pieces, topicStart };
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
export const lessonAudioFolder = (chapterId: string, lang: string, body: string, voice: string, units = false) =>
  `lessons/${chapterId}/${lang}/${fingerprint(body)}/${voice}-${VOICE_VERSION}${units ? "-units" : ""}`;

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
