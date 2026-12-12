/**
 * Prepares text for a voice that speaks one language, so it never meets a script it can't read.
 *
 * A lesson sometimes quotes Sanskrit or Hindi in Devanagari, or carries Telugu words. A voice set to
 * English, Telugu or Hindi reads other scripts badly: it mispronounces them, or switches to a different
 * sounding voice for a moment. Here, before recording:
 *   - English: Devanagari and Telugu become simple Roman spelling ("सत्यमेव जयते" -> "satyameva jayate"),
 *     and scholarly marks are dropped ("Kṛṣṇa" -> "Krishna").
 *   - Telugu: Devanagari becomes Telugu script. Both scripts spell Sanskrit sound for sound, so nothing is lost.
 *   - Hindi: Telugu becomes Devanagari.
 * Only what is spoken changes; the screen still shows the lesson as written.
 */
import type { Lang } from "@/lib/tutors";

const DEVA = 0x0900;
const TELU = 0x0c00;
const isDeva = (c: number) => c >= 0x0900 && c <= 0x097f;
const isTelu = (c: number) => c >= 0x0c00 && c <= 0x0c7f;

// Devanagari and Telugu share one layout, 0x300 apart, apart from these.
const DEVA_TO_TELU: Record<string, string> = { "ॐ": "ఓం", "़": "", "ॅ": "ె", "ॉ": "ొ", "ऍ": "ఎ", "ऑ": "ఒ", "ॄ": "ౄ" };
const TELU_TO_DEVA: Record<string, string> = {
  "ఎ": "ए", "ఒ": "ओ", "ె": "े", "ొ": "ो", "ఱ": "र", "ౘ": "च", "ౙ": "ज", "ఀ": "ँ", "ౕ": "", "ౖ": "ै",
};

function shift(text: string, from: (c: number) => boolean, base: number, to: number, special: Record<string, string>, check: RegExp) {
  let out = "";
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (!from(c)) {
      out += ch;
      continue;
    }
    if (ch in special) {
      out += special[ch];
      continue;
    }
    // The dandas (। ॥) are shared by both scripts.
    if (c === 0x0964 || c === 0x0965) {
      out += ch;
      continue;
    }
    const mapped = String.fromCodePoint(c - base + to);
    out += check.test(mapped) ? mapped : ch;
  }
  return out;
}

export const devanagariToTelugu = (t: string) => shift(t, isDeva, DEVA, TELU, DEVA_TO_TELU, /\p{Script=Telugu}/u);
export const teluguToDevanagari = (t: string) => shift(t, isTelu, TELU, DEVA, TELU_TO_DEVA, /\p{Script=Devanagari}/u);

// Simple Roman spelling an Indian English voice reads naturally (no diacritics).
const VOWELS: Record<string, string> = {
  "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo", "ऋ": "ri", "ॠ": "ree", "ऌ": "lri",
  "ए": "e", "ऎ": "e", "ऐ": "ai", "ओ": "o", "ऒ": "o", "औ": "au", "ऍ": "e", "ऑ": "o",
};
const SIGNS: Record<string, string> = {
  "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri", "ॄ": "ree", "े": "e", "ॆ": "e",
  "ै": "ai", "ो": "o", "ॊ": "o", "ौ": "au", "ॅ": "e", "ॉ": "o",
};
const CONSONANTS: Record<string, string> = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ng", "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "ny",
  "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n", "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
  "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r", "ल": "l", "ळ": "l", "व": "v",
  "श": "sh", "ष": "sh", "स": "s", "ह": "h", "क़": "k", "ख़": "kh", "ग़": "g", "ज़": "z", "ड़": "d", "ढ़": "dh", "फ़": "f",
};
const VIRAMA = "्";

/** Devanagari (or Telugu) to plain Roman letters, keeping every vowel as Sanskrit does ("dharma", "yoga"). */
export function indicToRoman(text: string): string {
  const s = teluguToDevanagari(text).normalize("NFC").replace(/ज्ञ/g, "\u0001"); // jña is said "gya"
  let out = "";
  const chars = [...s];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const next = chars[i + 1];
    if (ch === "\u0001") {
      out += "gy";
      if (next === VIRAMA) i++;
      else if (!(next in SIGNS)) out += "a";
      continue;
    }
    if (ch in CONSONANTS) {
      out += CONSONANTS[ch];
      if (next === VIRAMA) i++;
      else if (!(next in SIGNS) && next !== "़") out += "a";
      continue;
    }
    if (ch === "़") continue;
    if (ch in SIGNS) out += SIGNS[ch];
    else if (ch in VOWELS) out += VOWELS[ch];
    else if (ch === "ं" || ch === "ँ") out += /^[पफबभम]/.test(next ?? "") || !/[ऀ-ॿ]/.test(next ?? "") ? "m" : "n";
    else if (ch === "ः") out += "h";
    else if (ch === "ऽ") out += "";
    else if (ch === "ॐ") out += "om";
    else if (ch === "।" || ch === "॥") out += ".";
    else if (ch >= "०" && ch <= "९") out += String(ch.charCodeAt(0) - 0x0966);
    else out += ch;
  }
  return out;
}

/** Scholarly spellings ("Kṛṣṇa", "Śiva", "Rāma") in the letters an English voice expects. */
export function plainRoman(text: string): string {
  return text
    .replace(/[śŚṣṢ]/g, (c) => (c === c.toUpperCase() ? "Sh" : "sh"))
    .replace(/ṛ/g, "ri")
    .replace(/Ṛ/g, "Ri")
    .replace(/ṝ/g, "ree")
    .replace(/[ṃṁ]/g, "m")
    .replace(/[ṅñṇ]/g, "n")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .normalize("NFC");
}

/** Text ready for a voice speaking `lang`. */
export function forVoice(text: string, lang: Lang): string {
  if (lang === "en") return plainRoman(/[ऀ-ॿఀ-౿]/.test(text) ? indicToRoman(text) : text);
  if (lang === "te") return devanagariToTelugu(text);
  return teluguToDevanagari(text);
}
