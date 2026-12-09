import "server-only";
import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-opus-5-5";
export const isAiConfigured = Boolean(process.env.ANTHROPIC_API_KEY);

/** If the model declines a request (rare for school topics), the API retries on a recommended fallback. */
export const FALLBACK = {
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default",
} as const;

let client: Anthropic | null = null;
export function getClient() {
  client ??= new Anthropic();
  return client;
}
