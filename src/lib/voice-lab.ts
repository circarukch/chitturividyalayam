/**
 * The "Compare voices" check on the Tutors page: one short teaching passage, with Sanskrit words, a Devanagari
 * quote and a sum, recorded in several ways so the admin can hear the difference and choose.
 */
import type { Lang } from "@/lib/tutors";

export type LabSetting = "today" | "steady" | "v4";

export const LAB_SETTINGS: { id: LabSetting; title: string; about: string }[] = [
  {
    id: "today",
    title: "How the tutors sound today",
    about: "Bulbul v3, Sarvam's default variation, a little faster, and the passage sent exactly as written.",
  },
  {
    id: "steady",
    title: "New steady setting (in this update)",
    about: "Same voices, held steady from start to finish, a calmer teaching speed, and Sanskrit or Hindi words turned into the voice's own script.",
  },
  {
    id: "v4",
    title: "Sarvam's newer Bulbul v4 voices",
    about: "Newer, more natural voices made for one language each (a third cheaper). With the same steady setting. A tutor would get one of these per language.",
  },
];

/** Voices to try for each setting and language. v4 voices are made for one language and one style each. */
export const LAB_VOICES: Record<LabSetting, Record<Lang, string[]>> = {
  today: { en: ["kavitha", "tarun"], te: ["kavitha", "tarun"], hi: ["kavitha", "tarun"] },
  steady: { en: ["kavitha", "tarun"], te: ["kavitha", "tarun"], hi: ["kavitha", "tarun"] },
  v4: {
    en: ["aparna_en_edtech", "kalpit_en_edtech", "shubh_en_narration_gentle"],
    te: ["kavitha_te_narration", "tarun_te_narration", "kavitha_te_conversation"],
    hi: ["ritu_hi_edtech", "shruti_hi_edtech", "anand_hi_documentary"],
  },
};

/** "kavitha_te_narration" -> "Kavitha (narration)". */
export const labVoiceLabel = (v: string) => {
  const [name, , ...style] = v.split("_");
  const n = name.charAt(0).toUpperCase() + name.slice(1);
  return style.length ? `${n} (${style.join(" ").replace("edtech", "teaching")})` : n;
};

export const LAB_PASSAGE: Record<Lang, string> = {
  en: `Good morning! Today we will learn about wisdom from ancient India. In the old gurukul system, a student was called a shishya, and the teacher was the guru.
The Mundaka Upanishad gives us the words सत्यमेव जयते, which means "truth alone triumphs". You can see them under the Ashoka emblem on every rupee note.
Another beautiful idea is Vasudhaiva Kutumbakam: the whole world is one family. Even Lord Kṛṣṇa, in the Bhagavad Gita, teaches Arjuna to do his duty, his dharma, calmly.
Now think: if 3 friends share 12 mangoes equally, how many does each friend get? Yes, each friend gets 4 mangoes, because 12 ÷ 3 = 4.`,
  te: `శుభోదయం! ఈ రోజు మనం ప్రాచీన భారతదేశపు జ్ఞానం గురించి నేర్చుకుందాం. పూర్వం గురుకులంలో విద్యార్థిని శిష్యుడు అని, ఉపాధ్యాయుడిని గురువు అని పిలిచేవారు.
ముండకోపనిషత్తు మనకు सत्यमेव जयते అనే మాటలు ఇచ్చింది. అంటే "సత్యమే జయిస్తుంది" అని అర్థం.
మరొక అందమైన ఆలోచన వసుధైవ కుటుంబకమ్, అంటే ప్రపంచమంతా ఒకే కుటుంబం. మొక్కలు కిరణజన్య సంయోగక్రియ (Photosynthesis) ద్వారా తమ ఆహారాన్ని తయారు చేసుకుంటాయి.
ఇప్పుడు ఆలోచించండి: 3 మంది స్నేహితులు 12 మామిడి పండ్లను సమానంగా పంచుకుంటే, ఒక్కొక్కరికి ఎన్ని వస్తాయి? ఒక్కొక్కరికి 4 పండ్లు వస్తాయి.`,
  hi: `सुप्रभात! आज हम प्राचीन भारत के ज्ञान के बारे में सीखेंगे। पुराने गुरुकुल में विद्यार्थी को शिष्य और शिक्षक को गुरु कहा जाता था।
मुण्डक उपनिषद ने हमें "सत्यमेव जयते" शब्द दिए हैं, यानी सत्य की ही जीत होती है।
एक और सुंदर विचार है वसुधैव कुटुम्बकम्, यानी पूरी दुनिया एक परिवार है। पौधे प्रकाश संश्लेषण (Photosynthesis) से अपना भोजन बनाते हैं।
अब सोचिए: अगर 3 दोस्त 12 आम बराबर बाँटें, तो हर एक को कितने आम मिलेंगे? हर एक को 4 आम मिलेंगे।`,
};
