import "server-only";
import type { BetaMessageStream } from "@anthropic-ai/sdk/lib/BetaMessageStream";
import { reportClaudeError } from "@/lib/tutor-status";
import { logClaude, type UsageContext } from "@/lib/usage/log";
import { aiProblem } from "./errors";

/**
 * Marks a failure at the end of a streamed answer, e.g. "[[error:busy]]". The browser strips it and shows a
 * friendly message: "busy" (try again in a minute), "unavailable" (the school's AI account needs the admin),
 * "refusal" or "failed".
 */
export const errorMark = (code: string) => `\n\n[[error:${code}]]`;

/**
 * Sends Claude's text to the browser as it is written, then calls `onDone` with the whole text
 * (even if the student closed the page), so it can be saved. With `usage`, the call's cost is logged.
 */
export function streamToResponse(
  stream: BetaMessageStream,
  onDone: (text: string) => Promise<void>,
  headers: Record<string, string> = {},
  usage?: UsageContext,
) {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      let open = true;
      const send = (s: string) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(s));
        } catch {
          open = false;
        }
      };
      stream.on("text", (delta) => send(delta));
      stream
        .finalMessage()
        .then(async (message) => {
          if (usage) await logClaude(message, usage);
          const text = message.content
            .map((b) => (b.type === "text" ? b.text : ""))
            .join("")
            .trim();
          if (message.stop_reason === "refusal" || !text) send(errorMark("refusal"));
          else {
            if (message.stop_reason === "max_tokens") console.warn("tutor text hit max_tokens");
            await onDone(text).catch((err) => console.error("saving the tutor's text failed", err));
          }
        })
        .catch(async (err) => {
          send(errorMark(aiProblem(err)));
          await reportClaudeError(err);
        })
        .finally(() => {
          if (open) controller.close();
        });
    },
  });
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}
