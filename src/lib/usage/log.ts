import "server-only";
import { createServiceClient, isServiceConfigured } from "@/lib/supabase/admin";
import { claudeCostUsd, voiceCostInr } from "./pricing";

export type Activity =
  | "lesson"
  | "lesson_batch"
  | "question"
  | "question_check"
  | "material_read"
  | "tutor_check"
  | "voice_lesson"
  | "voice_answer"
  | "voice_intro"
  | "voice_greeting"
  | "voice_sample"
  | "planning"
  | "voice_break";

/** What a call was for and who caused it, saved with its cost. */
export type UsageContext = {
  activity: Activity;
  paidFor: "admin" | "student";
  userId?: string | null;
  chapterId?: string | null;
  lang?: string | null;
  tutorId?: string | null;
};

/** Who caused a call, from the signed-in person's role. */
/** Students pay as "student"; admins, the Principal and Teachers (school staff) as "admin". */
export const payer = (me: { role: string } | null | undefined) => (me && me.role !== "student" ? "admin" : "student") as "admin" | "student";

type Usage = {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
};

async function save(row: Record<string, unknown>) {
  if (!isServiceConfigured) return;
  try {
    const db = createServiceClient();
    const write = (r: Record<string, unknown>) =>
      r.ref ? db.from("ai_usage").upsert(r, { onConflict: "ref", ignoreDuplicates: true }) : db.from("ai_usage").insert(r);
    let { error } = await write(row);
    // A chapter, tutor or person deleted meanwhile: keep the cost, without the link.
    if (error?.code === "23503") ({ error } = await write({ ...row, chapter_id: null, tutor_id: null, user_id: null }));
    if (error) console.error("saving usage failed", error);
  } catch (err) {
    console.error("saving usage failed", err);
  }
}

const base = (ctx: UsageContext) => ({
  activity: ctx.activity,
  paid_for: ctx.paidFor,
  user_id: ctx.userId ?? null,
  chapter_id: ctx.chapterId ?? null,
  lang: ctx.lang ?? null,
  tutor_id: ctx.tutorId ?? null,
});

/** Saves the tokens and cost of one Claude reply. Never throws. */
export async function logClaude(
  message: { model?: string; usage?: Usage | null },
  ctx: UsageContext,
  opts: { batch?: boolean; ref?: string } = {},
) {
  const u = message.usage ?? {};
  const tokens = {
    input: u.input_tokens ?? 0,
    output: u.output_tokens ?? 0,
    cacheWrite: u.cache_creation_input_tokens ?? 0,
    cacheRead: u.cache_read_input_tokens ?? 0,
  };
  const model = message.model ?? "claude-opus-5-5";
  await save({
    ...base(ctx),
    service: "claude",
    model,
    input_tokens: tokens.input,
    output_tokens: tokens.output,
    cache_write_tokens: tokens.cacheWrite,
    cache_read_tokens: tokens.cacheRead,
    cost_usd: Number(claudeCostUsd(model, tokens, opts.batch).toFixed(6)),
    ref: opts.ref ?? null,
  });
}

/** Saves the characters and cost of one new Sarvam recording. Never throws. */
export async function logVoice(characters: number, voice: string, ctx: UsageContext, model = "bulbul:v3") {
  await save({
    ...base(ctx),
    service: "voice",
    voice,
    model,
    characters,
    cost_inr: Number(voiceCostInr(characters, model).toFixed(4)),
  });
}
