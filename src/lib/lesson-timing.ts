/**
 * Timing for the tutor's spoken lesson: how long each part is, where the student is in the whole lesson,
 * and which sentence the tutor is saying now. The voice gives no word timings, so a sentence's place inside
 * a part is worked out from its length, which is close enough to follow along.
 */
import type { Lang } from "./tutors";

/** Rough speaking speed of each voice, in characters a second, until real lengths are known. */
const CHARS_PER_SECOND: Record<Lang, number> = { en: 14, te: 11, hi: 13 };
/** Extra weight for the short pause after each sentence. */
const SENTENCE_PAUSE = 10;

export type Sentence = { text: string; part: number; paragraph: number; start: number; end: number };

/** Splits a paragraph into sentences, keeping decimals like 3.5 whole. */
export function splitSentences(text: string): string[] {
  const out: string[] = [];
  let cur = "";
  for (let i = 0; i < text.length; i++) {
    cur += text[i];
    if (/[.!?।]/.test(text[i])) {
      while (i + 1 < text.length && /[.!?।"'’”)\]]/.test(text[i + 1])) cur += text[++i];
      if (i + 1 >= text.length || /\s/.test(text[i + 1])) {
        if (cur.trim()) out.push(cur.trim());
        cur = "";
      }
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** The sentences of each piece, as paragraphs, with their share (0 to 1) of the piece's time. */
export function pieceSentences(pieces: string[]) {
  return pieces.map((piece, part) => {
    const paragraphs = piece.split("⁣").map((p) => splitSentences(p.trim()));
    const total = paragraphs.flat().reduce((n, s) => n + s.length + SENTENCE_PAUSE, 0) || 1;
    let at = 0;
    return paragraphs.map((sentences, paragraph) =>
      sentences.map((text) => {
        const start = at / total;
        at += text.length + SENTENCE_PAUSE;
        return { text, part, paragraph, start, end: at / total };
      }),
    );
  });
}

/**
 * Each piece's length in seconds: the real one where known, otherwise an estimate from its length,
 * tuned by how fast the voice actually spoke the pieces already heard.
 */
export function pieceLengths(pieces: string[], known: (number | null | undefined)[], lang: Lang) {
  let secs = 0;
  let chars = 0;
  pieces.forEach((p, i) => {
    const d = known[i];
    if (d && d > 0) {
      secs += d;
      chars += p.length;
    }
  });
  const perChar = chars > 200 ? secs / chars : 1 / CHARS_PER_SECOND[lang];
  const lengths = pieces.map((p, i) => known[i] || p.length * perChar);
  const starts: number[] = [];
  let t = 0;
  for (const l of lengths) {
    starts.push(t);
    t += l;
  }
  return { lengths, starts, total: t, exact: pieces.every((_, i) => Boolean(known[i])) };
}

/** Where a time in the whole lesson falls: which piece, and how far into it. */
export function locate(t: number, starts: number[], lengths: number[]) {
  let i = starts.length - 1;
  while (i > 0 && starts[i] > t) i--;
  const within = Math.max(0, Math.min(lengths[i] ?? 0, t - (starts[i] ?? 0)));
  return { part: Math.max(0, i), within };
}

/** 75 -> "1:15", 3725 -> "1:02:05". */
export function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}
