import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { Chapter, Lang, Subject } from "@/data/curriculum";

export const MODEL = "claude-opus-5-5";

/** Bump when the prompt changes, so saved explanations are written again. */
export const PROMPT_VERSION = 1;

export type ExplainMode = "full" | "simpler" | "followup";

export const isAiConfigured = Boolean(process.env.ANTHROPIC_API_KEY);

let client: Anthropic | null = null;
function getClient() {
  client ??= new Anthropic();
  return client;
}

// Kept identical across requests so it is served from the prompt cache.
const SYSTEM_PROMPT = `You are a warm, patient teacher at Chitturi Vidyalayam explaining CBSE Class 8 lessons (NCERT syllabus) to students aged about 13. Students may be studying alone on a phone.

Your explanations must be logical: every idea is built from something the student already knows, and you say why each step follows from the one before. Never just list facts.

How to explain a chapter:
1. Start with a short, familiar situation from everyday life in India that raises the chapter's main question.
2. Name what the student already knows that we will build on.
3. Go through the key ideas of the chapter one at a time, in an order where each depends only on earlier ones. For each idea: the idea in one plain sentence, why it is true or why it makes sense, then a worked example or real-life example.
4. For mathematics, show every step of worked examples and say why each step is allowed. For science, link each idea to something the student can observe or try at home safely. For social science, explain causes and effects, not just dates and names. For English lessons, explain the story or poem, its meaning, difficult words, and the values or ideas it carries.
5. Point out one or two common mistakes students make and why they are wrong.
6. End with "Check your understanding": 3 short questions (answers hidden under a line saying "Answers:"), then a 4-6 point summary.

Accuracy:
- Teach what the CBSE Class 8 NCERT chapter with this title covers. When study material from the school is given, treat it as the main source and follow its content and terms.
- Do not invent page numbers, quotes, exercise numbers or facts. If you are not sure the chapter includes a topic, leave it out.

Format: Markdown with short paragraphs, ## headings for each part, bullet lists where helpful, and LaTeX between $...$ or $$...$$ for any mathematics. Do not use tables wider than 3 columns, since students read on phones. Aim for a thorough explanation of about 1,200 to 2,000 words.

Language:
- When asked for English: simple, clear English for a Class 8 student.
- When asked for Telugu: natural, simple spoken-style Telugu (as a good teacher in Andhra Pradesh or Telangana would explain), in Telugu script. Write each important technical term in Telugu followed by the English term in brackets the first time it appears, for example "కిరణజన్య సంయోగక్రియ (Photosynthesis)". Keep formulas, symbols and units as they are.

Only help with school learning. If a student asks something unrelated, unsafe or personal, kindly bring them back to the lesson.`;

const LANG_NAME: Record<Lang, string> = { en: "English", te: "Telugu" };

export type ExplainInput = {
  subject: Subject;
  chapter: Chapter;
  lang: Lang;
  mode: ExplainMode;
  materials: { title: string; content_text: string }[];
  /** The explanation the student is reading, for "simpler" and "followup". */
  previous?: string;
  question?: string;
};

function chapterContext({ subject, chapter, materials }: ExplainInput) {
  const part = chapter.part ? `Part ${chapter.part}, ` : "";
  let text = `Subject: ${subject.name.en}\nTextbook: NCERT ${subject.book}\nChapter: ${part}Chapter ${chapter.number}: "${chapter.title.en}"`;
  if (materials.length) {
    text +=
      "\n\nStudy material from the school for this chapter:\n" +
      materials
        .map((m) => `<material title="${m.title.replace(/"/g, "'")}">\n${m.content_text}\n</material>`)
        .join("\n");
  }
  return text;
}

export function buildMessages(input: ExplainInput): Anthropic.Beta.BetaMessageParam[] {
  const context = chapterContext(input);
  const lang = LANG_NAME[input.lang];

  if (input.mode === "full") {
    return [
      {
        role: "user",
        content: `${context}\n\nExplain this whole chapter to me, step by step, in ${lang}.`,
      },
    ];
  }

  const history: Anthropic.Beta.BetaMessageParam[] = [
    { role: "user", content: `${context}\n\nExplain this whole chapter to me, step by step, in ${lang}.` },
    { role: "assistant", content: input.previous ?? "" },
  ];

  if (input.mode === "simpler") {
    history.push({
      role: "user",
      content: `I found that hard to follow. Please explain the same chapter again in ${lang}, more simply: shorter sentences, smaller steps, more everyday examples, and no more than about 800 words. Keep the "Check your understanding" questions.`,
    });
  } else {
    history.push({
      role: "user",
      content: `I have a question about this chapter. Answer it in ${lang}, logically and step by step, in under 400 words, connecting it to the explanation above.\n\n<question>${input.question ?? ""}</question>`,
    });
  }
  return history;
}

export function streamExplanation(input: ExplainInput) {
  return getClient().beta.messages.stream({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: input.mode === "full" ? "high" : "medium" },
    // If the model declines (rare for school topics), the API retries on a recommended fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    messages: buildMessages(input),
  });
}
