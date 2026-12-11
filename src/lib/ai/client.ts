import "server-only";
import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-opus-5-5";
export const isAiConfigured = Boolean(process.env.ANTHROPIC_API_KEY);

/** If the model declines (rare for school topics), the API retries on a recommended fallback model. */
export const FALLBACK = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } as const;

let client: Anthropic | null = null;
export function getClient() {
  client ??= new Anthropic();
  return client;
}

/**
 * Saved with each lesson. Change it when the teaching prompt changes: lessons saved under an older
 * tag are ignored and written again the next time a student opens the chapter.
 */
export const LESSON_TAG = `${MODEL}/classroom-2`;
