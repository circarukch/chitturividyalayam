/**
 * Prices used to work out what each AI call cost. Checked 12 Dec 2026:
 * - Anthropic (US dollars per million tokens): https://platform.claude.com/docs/en/about-claude/pricing
 *   Cache writes (5 minutes) cost 1.25 times the input price. Batches ("Prepare lessons ahead") are half price.
 * - Sarvam AI Bulbul v3 (rupees, before GST): ₹30 per 10,000 characters, pay as you go. https://docs.sarvam.ai/api/pricing
 * If a price changes, change it here: only calls made after that use the new price.
 */
export type TokenPrice = { input: number; output: number; cacheWrite: number; cacheRead: number };

export const CLAUDE_PRICES: Record<string, TokenPrice> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheWrite: 5, cacheRead: 0.2 },
  // Models the API can hand a request to if Claude Opus 5.5 declines it.
  "claude-opus-5": { input: 5, output: 25, cacheWrite: 6.25, cacheRead: 0.5 },
  "claude-opus-4-8": { input: 5, output: 25, cacheWrite: 6.25, cacheRead: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheWrite: 2.5, cacheRead: 0.1 },
  "claude-sonnet-5": { input: 2, output: 10, cacheWrite: 2.5, cacheRead: 0.2 },
};
const DEFAULT_PRICE = CLAUDE_PRICES["claude-opus-5-5"];

export const BATCH_DISCOUNT = 0.5;

/** Rupees per character for Sarvam Bulbul v3. */
export const VOICE_INR_PER_CHAR = 30 / 10_000;

export type TokenCounts = { input: number; output: number; cacheWrite: number; cacheRead: number };

export function claudeCostUsd(model: string, t: TokenCounts, batch = false) {
  const p = CLAUDE_PRICES[model] ?? CLAUDE_PRICES[model.replace(/-\d{8}$/, "")] ?? DEFAULT_PRICE;
  const usd = (t.input * p.input + t.output * p.output + t.cacheWrite * p.cacheWrite + t.cacheRead * p.cacheRead) / 1_000_000;
  return batch ? usd * BATCH_DISCOUNT : usd;
}

/** Rupees per character for each Sarvam voice model (Bulbul v4 Flash is cheaper than v3). */
const VOICE_MODEL_INR_PER_CHAR: Record<string, number> = { "bulbul:v3": VOICE_INR_PER_CHAR, "bulbul:v4-flash": 20 / 10_000 };

export const voiceCostInr = (characters: number, model = "bulbul:v3") => characters * (VOICE_MODEL_INR_PER_CHAR[model] ?? VOICE_INR_PER_CHAR);
