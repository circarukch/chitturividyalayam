import type { Lang } from "@/data/curriculum";

export const LANGS: Lang[] = ["en", "te"];
export const LANG_LABEL: Record<Lang, string> = { en: "English", te: "తెలుగు" };

const en = {
  siteName: "Chitturi Vidyalayam",
  tagline: "Learn every chapter, step by step, in English or Telugu.",
  heroTitle: "Understand it first. Then test yourself.",
  heroBody:
    "Pick any subject and chapter from the Class 8 CBSE NCERT syllabus. We explain it logically, in the language you choose, and then you take a test made just for you.",
  startLearning: "Start learning",
  browseSubjects: "Browse subjects",
  login: "Log in",
  signup: "Sign up",
  logout: "Log out",
  dashboard: "Staff dashboard",
  subjects: "Subjects",
  chapters: "chapters",
  chooseSubject: "Choose a subject",
  chooseChapter: "Choose a chapter",
  part: "Part",
  chapter: "Chapter",
  backToSubjects: "All subjects",
  explainTitle: "Explanation",
  explainSoon:
    "Step-by-step explanations for this chapter are being built and will appear here soon.",
  takeTest: "Take a test on this chapter",
  testSoon: "Tests open after the explanation feature is ready.",
  feature1Title: "Logical explanations",
  feature1Body: "Each idea is built from the one before, with everyday examples.",
  feature2Title: "English or Telugu",
  feature2Body: "Switch language any time. The whole site follows your choice.",
  feature3Title: "A test made for you",
  feature3Body: "Every student gets a different question paper, whenever they are ready.",
  email: "Email",
  password: "Password",
  fullName: "Full name",
  school: "School (optional)",
  haveAccount: "Already have an account?",
  noAccount: "New here?",
  checkEmail: "Check your email to confirm your account, then log in.",
  authNotConfigured:
    "Logins are not switched on yet on this preview. You can still browse subjects and chapters.",
  staffOnly: "This page is for school staff only.",
  welcome: "Welcome",
  staffWelcome:
    "Uploads, student results and answer reviews will appear here as we build them.",
  students: "Students",
  footer: "Chitturi Vidyalayam. Learning made clear.",
  language: "Language",
};

export type Dictionary = typeof en;

const te: Dictionary = {
  siteName: "చిట్టూరి విద్యాలయం",
  tagline: "ప్రతి అధ్యాయాన్ని దశలవారీగా, ఇంగ్లీష్ లేదా తెలుగులో నేర్చుకోండి.",
  heroTitle: "ముందు అర్థం చేసుకోండి. తర్వాత పరీక్ష రాయండి.",
  heroBody:
    "8వ తరగతి CBSE NCERT సిలబస్ నుండి ఏ సబ్జెక్టు, ఏ అధ్యాయమైనా ఎంచుకోండి. మీరు ఎంచుకున్న భాషలో తార్కికంగా వివరిస్తాము, ఆ తర్వాత మీ కోసమే తయారైన పరీక్ష రాయండి.",
  startLearning: "నేర్చుకోవడం ప్రారంభించండి",
  browseSubjects: "సబ్జెక్టులు చూడండి",
  login: "లాగిన్",
  signup: "సైన్ అప్",
  logout: "లాగ్ అవుట్",
  dashboard: "సిబ్బంది డాష్‌బోర్డ్",
  subjects: "సబ్జెక్టులు",
  chapters: "అధ్యాయాలు",
  chooseSubject: "సబ్జెక్టును ఎంచుకోండి",
  chooseChapter: "అధ్యాయాన్ని ఎంచుకోండి",
  part: "భాగం",
  chapter: "అధ్యాయం",
  backToSubjects: "అన్ని సబ్జెక్టులు",
  explainTitle: "వివరణ",
  explainSoon:
    "ఈ అధ్యాయానికి దశలవారీ వివరణలు తయారవుతున్నాయి, త్వరలో ఇక్కడ కనిపిస్తాయి.",
  takeTest: "ఈ అధ్యాయంపై పరీక్ష రాయండి",
  testSoon: "వివరణ సౌకర్యం సిద్ధమైన తర్వాత పరీక్షలు ప్రారంభమవుతాయి.",
  feature1Title: "తార్కిక వివరణలు",
  feature1Body: "ప్రతి భావనను ముందటి దాని ఆధారంగా, రోజువారీ ఉదాహరణలతో వివరిస్తాము.",
  feature2Title: "ఇంగ్లీష్ లేదా తెలుగు",
  feature2Body: "ఎప్పుడైనా భాష మార్చుకోండి. మొత్తం సైట్ మీ ఎంపికను అనుసరిస్తుంది.",
  feature3Title: "మీ కోసమే పరీక్ష",
  feature3Body: "ప్రతి విద్యార్థికి వేరే ప్రశ్నాపత్రం, వారు సిద్ధమైనప్పుడు.",
  email: "ఈమెయిల్",
  password: "పాస్‌వర్డ్",
  fullName: "పూర్తి పేరు",
  school: "పాఠశాల (ఐచ్ఛికం)",
  haveAccount: "ఇప్పటికే ఖాతా ఉందా?",
  noAccount: "కొత్తగా వచ్చారా?",
  checkEmail: "మీ ఖాతాను నిర్ధారించడానికి ఈమెయిల్ చూడండి, తర్వాత లాగిన్ అవ్వండి.",
  authNotConfigured:
    "ఈ ప్రివ్యూలో లాగిన్‌లు ఇంకా ప్రారంభం కాలేదు. మీరు సబ్జెక్టులు మరియు అధ్యాయాలు చూడవచ్చు.",
  staffOnly: "ఈ పేజీ పాఠశాల సిబ్బందికి మాత్రమే.",
  welcome: "స్వాగతం",
  staffWelcome:
    "అప్‌లోడ్‌లు, విద్యార్థుల ఫలితాలు మరియు సమాధాన సమీక్షలు ఇక్కడ కనిపిస్తాయి.",
  students: "విద్యార్థులు",
  footer: "చిట్టూరి విద్యాలయం. స్పష్టమైన అభ్యాసం.",
  language: "భాష",
};

export const dictionaries: Record<Lang, Dictionary> = { en, te };
