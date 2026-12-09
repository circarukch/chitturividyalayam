// CBSE Class 8 curriculum, based on the NCERT textbooks used from 2025-26.
// Telugu titles are translations for students; NCERT publishes these books in English.
// Add more grades or boards by adding another Grade object to `grades`.

export type Lang = "en" | "te";
export type Text = Record<Lang, string>;

export type Chapter = {
  slug: string;
  number: number;
  part?: 1 | 2;
  title: Text;
};

export type Subject = {
  slug: string;
  name: Text;
  book: string;
  icon: string;
  chapters: Chapter[];
};

export type Grade = {
  slug: string;
  board: string;
  name: Text;
  subjects: Subject[];
};

function chapters(
  list: Array<[en: string, te: string, part?: 1 | 2]>,
): Chapter[] {
  const counters: Record<string, number> = {};
  return list.map(([en, te, part], i) => {
    const key = String(part ?? 0);
    counters[key] = (counters[key] ?? 0) + 1;
    return {
      slug: `ch-${i + 1}`,
      number: counters[key],
      part,
      title: { en, te },
    };
  });
}

export const grade8: Grade = {
  slug: "class-8",
  board: "CBSE",
  name: { en: "Class 8", te: "8వ తరగతి" },
  subjects: [
    {
      slug: "mathematics",
      name: { en: "Mathematics", te: "గణితం" },
      book: "Ganita Prakash (Part 1 & 2)",
      icon: "➗",
      chapters: chapters([
        ["A Square and a Cube", "చతురస్రం మరియు ఘనం", 1],
        ["Power Play", "ఘాతాల ఆట", 1],
        ["A Story of Numbers", "సంఖ్యల కథ", 1],
        ["Quadrilaterals", "చతుర్భుజాలు", 1],
        ["Number Play", "సంఖ్యలతో ఆట", 1],
        ["We Distribute, Yet Things Multiply", "పంచుతాం, అయినా గుణిస్తాయి", 1],
        ["Proportional Reasoning – 1", "అనుపాత తార్కికం – 1", 1],
        ["Fractions in Disguise", "మారువేషంలో భిన్నాలు", 2],
        ["The Baudhayana–Pythagoras Theorem", "బౌధాయన–పైథాగరస్ సిద్ధాంతం", 2],
        ["Proportional Reasoning – 2", "అనుపాత తార్కికం – 2", 2],
        ["Exploring Some Geometric Themes", "కొన్ని జ్యామితీయ అంశాల అన్వేషణ", 2],
        ["Tales by Dots and Lines", "చుక్కలు మరియు గీతలు చెప్పే కథలు", 2],
        ["Algebra Play", "బీజగణితంతో ఆట", 2],
        ["Area", "వైశాల్యం", 2],
      ]),
    },
    {
      slug: "science",
      name: { en: "Science", te: "విజ్ఞాన శాస్త్రం" },
      book: "Curiosity",
      icon: "🔬",
      chapters: chapters([
        ["Exploring the Investigative World of Science", "విజ్ఞాన శాస్త్ర పరిశోధనా ప్రపంచం"],
        ["The Invisible Living World: Beyond Our Naked Eye", "కంటికి కనిపించని జీవ ప్రపంచం"],
        ["Health: The Ultimate Treasure", "ఆరోగ్యమే మహాభాగ్యం"],
        ["Electricity: Magnetic and Heating Effects", "విద్యుత్: అయస్కాంత మరియు ఉష్ణ ఫలితాలు"],
        ["Exploring Forces", "బలాల అన్వేషణ"],
        ["Pressure, Winds, Storms, and Cyclones", "పీడనం, గాలులు, తుఫానులు మరియు చక్రవాతాలు"],
        ["Particulate Nature of Matter", "పదార్థం యొక్క కణ స్వభావం"],
        ["Nature of Matter: Elements, Compounds, and Mixtures", "పదార్థ స్వభావం: మూలకాలు, సమ్మేళనాలు మరియు మిశ్రమాలు"],
        ["The Amazing World of Solutes, Solvents, and Solutions", "ద్రావితాలు, ద్రావణులు మరియు ద్రావణాల అద్భుత ప్రపంచం"],
        ["Light: Mirrors and Lenses", "కాంతి: దర్పణాలు మరియు కటకాలు"],
        ["Keeping Time with the Skies", "ఆకాశంతో కాలాన్ని లెక్కించడం"],
        ["How Nature Works in Harmony", "ప్రకృతి సామరస్యంగా ఎలా పనిచేస్తుంది"],
        ["Our Home: Earth, a Unique Life-Sustaining Planet", "మన ఇల్లు: జీవానికి ఆధారమైన ప్రత్యేక గ్రహం భూమి"],
      ]),
    },
    {
      slug: "social-science",
      name: { en: "Social Science", te: "సాంఘిక శాస్త్రం" },
      book: "Exploring Society: India and Beyond (Part 1 & 2)",
      icon: "🌏",
      chapters: chapters([
        ["Natural Resources and Their Use", "సహజ వనరులు మరియు వాటి వినియోగం", 1],
        ["Reshaping India's Political Map", "భారత రాజకీయ పటం పునర్నిర్మాణం", 1],
        ["The Rise of the Marathas", "మరాఠాల ఆవిర్భావం", 1],
        ["The Colonial Era in India", "భారతదేశంలో వలస పాలనా కాలం", 1],
        ["Universal Franchise and India's Electoral System", "సార్వత్రిక వయోజన ఓటు హక్కు మరియు భారత ఎన్నికల వ్యవస్థ", 1],
        ["The Parliamentary System: Legislature and Executive", "పార్లమెంటరీ వ్యవస్థ: శాసన మరియు కార్యనిర్వాహక వ్యవస్థలు", 1],
        ["Factors of Production", "ఉత్పత్తి కారకాలు", 1],
        ["World Geography: Some Glimpses", "ప్రపంచ భూగోళశాస్త్రం: కొన్ని సంగ్రహావలోకనాలు", 2],
        ["India's Long Road to Independence", "స్వాతంత్ర్యానికి భారతదేశపు సుదీర్ఘ ప్రయాణం", 2],
        ["A Journey Through Indian Architecture", "భారతీయ వాస్తుశిల్పం గుండా ఒక ప్రయాణం", 2],
        ["The Role of the Judiciary in Our Society", "మన సమాజంలో న్యాయవ్యవస్థ పాత్ర", 2],
        ["Citizenship: Rights and Duties", "పౌరసత్వం: హక్కులు మరియు విధులు", 2],
        ["Dynamics of Population", "జనాభా గతిశీలత", 2],
        ["India's Urban Landscape", "భారతదేశ పట్టణ స్వరూపం", 2],
        ["Cultural Currents: 13th to 17th Centuries", "సాంస్కృతిక ప్రవాహాలు: 13వ నుండి 17వ శతాబ్దాలు", 2],
      ]),
    },
    {
      slug: "english",
      name: { en: "English", te: "ఇంగ్లీష్" },
      book: "Poorvi",
      icon: "📖",
      chapters: chapters([
        ["The Wit that Won Hearts", "హృదయాలను గెలిచిన చమత్కారం"],
        ["A Concrete Example", "ఒక స్పష్టమైన ఉదాహరణ"],
        ["Wisdom Paves the Way", "జ్ఞానం దారి చూపుతుంది"],
        ["A Tale of Valour: Major Somnath Sharma and the Battle of Badgam", "శౌర్య గాథ: మేజర్ సోమనాథ్ శర్మ మరియు బద్గాం యుద్ధం"],
        ["Somebody's Mother", "ఎవరో ఒకరి తల్లి"],
        ["Verghese Kurien – I Too Had A Dream", "వర్గీస్ కురియన్ – నాకూ ఒక కల ఉంది"],
        ["The Case of the Fifth Word", "ఐదవ పదం కేసు"],
        ["The Magic Brush of Dreams", "కలల మాయా కుంచె"],
        ["Spectacular Wonders", "అద్భుతమైన వింతలు"],
        ["The Cherry Tree", "చెర్రీ చెట్టు"],
        ["Harvest Hymn", "పంట గీతం"],
        ["Waiting for the Rain", "వాన కోసం ఎదురుచూపు"],
        ["Feathered Friend", "రెక్కల నేస్తం"],
        ["Magnifying Glass", "భూతద్దం"],
        ["Bibha Choudhuri: The Beam of Light that Lit the Path for Women in Indian Science", "బిభా చౌధురి: భారతీయ విజ్ఞానంలో మహిళలకు దారి చూపిన కాంతి కిరణం"],
      ]),
    },
  ],
};

export const grades: Grade[] = [grade8];

export function getSubject(slug: string): Subject | undefined {
  return grade8.subjects.find((s) => s.slug === slug);
}

export function getChapter(
  subjectSlug: string,
  chapterSlug: string,
): { subject: Subject; chapter: Chapter } | undefined {
  const subject = getSubject(subjectSlug);
  const chapter = subject?.chapters.find((c) => c.slug === chapterSlug);
  return subject && chapter ? { subject, chapter } : undefined;
}
