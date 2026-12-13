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

const BREAK_WORDS: Record<Lang, Record<number, string>> = {
  en: { 30: "half a minute", 60: "one minute", 90: "one and a half minutes", 120: "two minutes" },
  te: { 30: "అర నిమిషం", 60: "ఒక నిమిషం", 90: "ఒకటిన్నర నిమిషాలు", 120: "రెండు నిమిషాలు" },
  hi: { 30: "आधे मिनट", 60: "एक मिनट", 90: "डेढ़ मिनट", 120: "दो मिनट" },
};

/** How long a break is, in words, for the screen. */
export const breakWords = (lang: Lang, seconds: number) => BREAK_WORDS[lang][seconds] ?? BREAK_WORDS[lang][60];

/**
 * What the tutor says when it gives a short break after a topic. The same for every student, so it is
 * recorded once per tutor, language and break length.
 */
export function breakLine(lang: Lang, seconds: number) {
  const d = breakWords(lang, seconds);
  return {
    en: `Well done, we have finished this part! Let's take a short break of ${d}. Stand up and stretch, look at something far away to rest your eyes, and drink some water. Press Continue when you are ready.`,
    te: `బాగా చేశారు, ఈ భాగం పూర్తయింది! ఇప్పుడు ${d} చిన్న విరామం తీసుకుందాం. లేచి నిలబడి కాస్త ఒళ్ళు విరుచుకోండి, కళ్ళకు విశ్రాంతి కోసం దూరంగా చూడండి, కొన్ని నీళ్ళు తాగండి. సిద్ధమయ్యాక Continue నొక్కండి.`,
    hi: `शाबाश, यह हिस्सा पूरा हो गया! चलिए, अब ${d} का छोटा-सा ब्रेक लेते हैं। खड़े होकर थोड़ा स्ट्रेच कीजिए, आँखों को आराम देने के लिए दूर देखिए, और थोड़ा पानी पी लीजिए। तैयार हों तो Continue दबाइए।`,
  }[lang];
}
