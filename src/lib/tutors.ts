export type Lang = "en" | "te";
export const LANGS: Lang[] = ["en", "te"];
export const isLang = (v: unknown): v is Lang => v === "en" || v === "te";
export const LANG_LABEL: Record<Lang, string> = { en: "English", te: "తెలుగు" };

export type Tutor = {
  id: string;
  name: string;
  name_te: string;
  gender: "female" | "male";
  voice: string;
  intro_en: string;
  intro_te: string;
  avatar: string;
  active: boolean;
  position: number;
};

export const TUTOR_COLUMNS = "id, name, name_te, gender, voice, intro_en, intro_te, avatar, active, position";

/** Sarvam Bulbul v3 voices (all speak English and Telugu). Grouped by the voice's name. */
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

export const tutorIntro = (t: Pick<Tutor, "intro_en" | "intro_te" | "name" | "name_te">, lang: Lang) =>
  (lang === "te" ? t.intro_te : t.intro_en) ||
  (lang === "te" ? `నమస్తే! నేను ${t.name_te || t.name}. రండి, కలిసి నేర్చుకుందాం!` : `Hello! I'm ${t.name}. Let's learn together!`);

export const VOICE_SAMPLE: Record<Lang, string> = {
  en: "Hello! Today we will learn why a square number always has an odd number of factors. Let's start with a small example.",
  te: "నమస్తే! ఈ రోజు మనం కిరణజన్య సంయోగక్రియ గురించి నేర్చుకుందాం. మొక్కలు తమ ఆహారాన్ని ఎలా తయారు చేసుకుంటాయో చూద్దాం.",
};
