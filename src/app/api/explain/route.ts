import Anthropic from "@anthropic-ai/sdk";
import { getChapter, type Lang } from "@/data/curriculum";
import {
  MODEL,
  PROMPT_VERSION,
  isAiConfigured,
  streamExplanation,
  type ExplainMode,
} from "@/lib/ai/explain";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAuthConfigured } from "@/lib/supabase/config";
import { createClient, getCurrentProfile } from "@/lib/supabase/server";

// Long Telugu explanations can take a couple of minutes to write.
export const maxDuration = 300;

const DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT ?? 20);
const MAX_PREVIOUS = 40_000;
const MAX_QUESTION = 1_000;

type Body = {
  subject?: string;
  chapter?: string;
  lang?: string;
  mode?: string;
  previous?: string;
  question?: string;
};

function error(status: number, code: string) {
  return Response.json({ error: code }, { status });
}

export async function POST(request: Request) {
  if (!isAiConfigured) return error(503, "ai-not-configured");

  // Explanations cost money to write, so only signed-in students may ask for them.
  // Without logins switched on, allow it only on a developer's own machine.
  const profile = await getCurrentProfile();
  if (isAuthConfigured ? !profile : process.env.NODE_ENV === "production") {
    return error(401, "login-required");
  }

  const body = (await request.json().catch(() => ({}))) as Body;
  const found = getChapter(body.subject ?? "", body.chapter ?? "");
  if (!found) return error(400, "unknown-chapter");
  const lang: Lang = body.lang === "te" ? "te" : "en";
  const mode: ExplainMode =
    body.mode === "simpler" || body.mode === "followup" ? body.mode : "full";
  const previous = (body.previous ?? "").slice(0, MAX_PREVIOUS);
  const question = (body.question ?? "").trim().slice(0, MAX_QUESTION);
  if (mode !== "full" && !previous) return error(400, "missing-previous");
  if (mode === "followup" && !question) return error(400, "missing-question");

  const { subject, chapter } = found;
  const admin = createAdminClient();

  // A saved explanation is served straight away and doesn't count toward the daily limit.
  if (mode === "full" && isAuthConfigured) {
    const supabase = await createClient();
    const { data: saved } = await supabase
      .from("explanations")
      .select("content")
      .match({ subject: subject.slug, chapter: chapter.slug, lang, prompt_version: PROMPT_VERSION })
      .maybeSingle();
    if (saved?.content) {
      return new Response(saved.content, {
        headers: { "Content-Type": "text/plain; charset=utf-8", "X-Explanation": "saved" },
      });
    }
  }

  if (profile && admin) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count } = await admin
      .from("ai_usage")
      .select("id", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .gte("created_at", since);
    if ((count ?? 0) >= DAILY_LIMIT) return error(429, "daily-limit");
  }

  let materials: { title: string; content_text: string }[] = [];
  if (admin) {
    const { data } = await admin
      .from("study_materials")
      .select("title, content_text")
      .match({ subject: subject.slug, chapter: chapter.slug })
      .order("created_at");
    materials = data ?? [];
  }

  const stream = streamExplanation({ subject, chapter, lang, mode, materials, previous, question });
  const encoder = new TextEncoder();

  const output = new ReadableStream<Uint8Array>({
    async start(controller) {
      let text = "";
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            text += event.delta.text;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const message = await stream.finalMessage();

        if (message.stop_reason === "refusal") {
          controller.enqueue(encoder.encode("\n\n[[error:refusal]]"));
        } else if (admin && profile) {
          await admin.from("ai_usage").insert({
            user_id: profile.id,
            kind: mode,
            subject: subject.slug,
            chapter: chapter.slug,
            input_tokens: message.usage.input_tokens,
            output_tokens: message.usage.output_tokens,
          });
          // Save complete chapter explanations for every other student.
          if (mode === "full" && message.stop_reason === "end_turn" && text.length > 500) {
            await admin.from("explanations").upsert(
              {
                subject: subject.slug,
                chapter: chapter.slug,
                lang,
                prompt_version: PROMPT_VERSION,
                content: text,
                model: message.model ?? MODEL,
              },
              { onConflict: "subject,chapter,lang,prompt_version", ignoreDuplicates: true },
            );
          }
        }
      } catch (err) {
        const code = err instanceof Anthropic.RateLimitError ? "busy" : "failed";
        console.error("explain failed", err);
        controller.enqueue(encoder.encode(`\n\n[[error:${code}]]`));
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(output, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
