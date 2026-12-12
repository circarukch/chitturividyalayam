import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/**
 * What went wrong when asking Claude, in the words students and admins see:
 * - "busy": Anthropic is overloaded or slow for a moment. Trying again soon usually works.
 * - "unavailable": the school's Anthropic account can't be used right now (no credit left, the monthly
 *   spend limit reached, or the key is wrong or switched off). Only the admin can fix it.
 * - "failed": anything else.
 */
export type AiProblem = "busy" | "unavailable" | "failed";

export function aiProblem(err: unknown): AiProblem {
  if (err instanceof Anthropic.APIConnectionError) return "busy"; // also covers timeouts
  if (err instanceof Anthropic.APIError) {
    const s = err.status ?? 0;
    if (s === 401 || s === 402 || s === 403) return "unavailable";
    if (err.type === "billing_error" || err.type === "authentication_error" || err.type === "permission_error") return "unavailable";
    // A low credit balance or a reached spend limit has come back as a plain 400 in the past.
    if (s === 400 && /credit balance|usage limit|spend limit/i.test(err.message)) return "unavailable";
    if (s === 429 || s >= 500) return "busy";
  }
  return "failed";
}

/** A plain-English line for the admin about a Claude failure, with what to do. */
export function aiProblemForAdmin(err: unknown): string {
  const kind = aiProblem(err);
  const said = err instanceof Error ? err.message.slice(0, 300) : String(err).slice(0, 300);
  if (kind === "unavailable") {
    if (err instanceof Anthropic.APIError && (err.status === 401 || err.type === "authentication_error"))
      return `Anthropic did not accept the API key. Check ANTHROPIC_API_KEY in Vercel. (Anthropic said: ${said})`;
    return `Anthropic refused because of the account: usually no credit left or the monthly spend limit reached. Add credits or raise the limit in the Claude Console. (Anthropic said: ${said})`;
  }
  if (kind === "busy") return `Anthropic was busy or unreachable for a moment. This usually clears up by itself. (Anthropic said: ${said})`;
  return `Something unexpected went wrong. (Anthropic said: ${said})`;
}
