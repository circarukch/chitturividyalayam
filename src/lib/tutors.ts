export type Lang = "en" | "te" | "hi";
export const LANGS: Lang[] = ["en", "te", "hi"];
export const isLang = (v: unknown): v is Lang => v === "en" || v === "te" || v === "hi";
/** Each language written in itself, for the language buttons. */
/** The last lesson language a student picked, so it is ready next time. */
/** How many questions a student can ask the tutors in a day (admins aren't limited). */
export const DAILY_QUESTIONS = 40;

export const LANG_COOKIE = "cv-lang";

export const LANG_LABEL: Record<Lang, string> = { en: "English", te: "తెలుగు", hi: "हिन्दी" };
/** Each language's name in English, for admin pages. */
export const LANG_NAME_EN: Record<Lang, string> = { en: "English", te: "Telugu", hi: "Hindi" };
/** The speech and voice-typing code for each language. */
export const LANG_CODE: Record<Lang, string> = { en: "en-IN", te: "te-IN", hi: "hi-IN" };

export type Tutor = {
  id: string;
  name: string;
  name_te: string;
  name_hi: string;
  gender: "female" | "male";
  voice: string;
  intro_en: string;
  intro_te: string;
  intro_hi: string;
  avatar: string;
  active: boolean;
  position: number;
};

export const TUTOR_COLUMNS = "id, name, name_te, name_hi, gender, voice, intro_en, intro_te, intro_hi, avatar, active, position";

/** Sarvam Bulbul v3 voices (all speak English, Telugu and Hindi). Grouped by the voice's name. */
export const VOICES: { group: string; voices: string[] }[] = [
  {
    group: "Women's voices",
    voices: ["kavitha", "priya", "kavya", "shruti", "neha", "ritu", "pooja", "simran", "ishita", "shreya", "roopa", "tanya", "suhani", "rupali"],
  },
  {
    group: "Men's voices",
    voices: ["tarun", "shubh", "aditya", "rahul", "gokul", "vijay", "anand", "mani", "rohan", "amit", "dev", "ratan", "varun", "manan", "sumit", "kabir", "aayan", "ashutosh", "advait", "sunny", "mohit", "rehan", "soham"],
  },
];
export const ALL_VOICES = VOICES.flatMap((g) => g.voices);
export const voiceLabel = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);

/** The tutor's name as written in that language (English name if none is set). */
export const tutorName = (t: Pick<Tutor, "name" | "name_te" | "name_hi">, lang: Lang) =>
  (lang === "te" ? t.name_te : lang === "hi" ? t.name_hi : "") || t.name;

export const tutorIntro = (t: Pick<Tutor, "intro_en" | "intro_te" | "intro_hi" | "name" | "name_te" | "name_hi">, lang: Lang) =>
  ({ en: t.intro_en, te: t.intro_te, hi: t.intro_hi })[lang] ||
  {
    en: `Hello! I'm ${t.name}. Let's learn together!`,
    te: `నమస్తే! నేను ${tutorName(t, "te")}. రండి, కలిసి నేర్చుకుందాం!`,
    hi: `नमस्ते! मैं ${tutorName(t, "hi")} हूँ। चलो, साथ मिलकर सीखते हैं!`,
  }[lang];

/**
 * What the tutor says to the student before the lesson starts: hello by name the first time,
 * welcome back when carrying on. Kept short, so its recording costs almost nothing; it is recorded
 * once for each name, tutor and language, and shared by everyone with the same name.
 */
export function lessonGreeting(
  t: Pick<Tutor, "name" | "name_te" | "name_hi" | "gender">,
  lang: Lang,
  studentName: string | null | undefined,
  back: boolean,
) {
  const n = (studentName ?? "").replace(/[^\p{L}\p{M}\s.'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 60);
  const to = n ? ` ${n}` : "";
  const tn = tutorName(t, lang);
  if (back)
    return {
      en: `Welcome back${n ? `, ${n}` : ""}! It's ${tn} again. Let's carry on from where we stopped.`,
      te: `మళ్ళీ స్వాగతం${n ? `, ${n}` : ""}! నేను ${tn}. మనం ఆపిన చోటు నుంచి కొనసాగిద్దాం.`,
      hi: `फिर से स्वागत है${n ? `, ${n}` : ""}! मैं ${tn} हूँ। चलिए, वहीं से आगे बढ़ते हैं जहाँ हम रुके थे।`,
    }[lang];
  return {
    en: `Hello${to}! I'm ${tn}, your tutor. I'm so happy to learn with you today. Let's begin!`,
    te: `నమస్తే${to}! నేను ${tn}, మీ ట్యూటర్‌ని. ఈ రోజు మీతో కలిసి నేర్చుకోవడం నాకు చాలా సంతోషం. మొదలుపెడదాం!`,
    hi: `नमस्ते${to}! मैं ${tn} हूँ, ${t.gender === "male" ? "आपका" : "आपकी"} ट्यूटर। आज आपके साथ सीखकर मुझे बहुत खुशी होगी। चलिए, शुरू करते हैं!`,
  }[lang];
}

export const VOICE_SAMPLE: Record<Lang, string> = {
  en: "Hello! Today we will learn why a square number always has an odd number of factors. Let's start with a small example.",
  te: "నమస్తే! ఈ రోజు మనం కిరణజన్య సంయోగక్రియ గురించి నేర్చుకుందాం. మొక్కలు తమ ఆహారాన్ని ఎలా తయారు చేసుకుంటాయో చూద్దాం.",
  hi: "नमस्ते! आज हम प्रकाश संश्लेषण के बारे में सीखेंगे। देखते हैं कि पौधे अपना भोजन कैसे बनाते हैं।",
};
