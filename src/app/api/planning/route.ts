import { streamPlanDraft, streamPlanningReply, type PlanningMessage } from "@/lib/ai/planning";
import { streamToResponse } from "@/lib/ai/stream-response";
import { planningContext, targetName } from "@/lib/planning-context";
import { createServiceClient } from "@/lib/supabase/admin";
import { getProfile } from "@/lib/supabase/server";
import { parseTarget, targetKey, targetLinks } from "@/lib/teaching-plans";
import { json, tutorReady } from "@/lib/tutor-server";
import type { UsageContext } from "@/lib/usage/log";

// Reading a long chapter's material the first time can take a while.
export const maxDuration = 300;

/**
 * The Tutor Protocol tab (admins only).
 *   { target, mode: "chat", message }  saves the admin's message and streams the tutor's reply (then saves it)
 *   { target, mode: "draft", plan }    streams a written-up teaching plan from the discussion (not saved)
 */
export async function POST(request: Request) {
  const me = await getProfile();
  if (me?.role !== "admin") return json({ error: "login-required" }, 401);
  if (!tutorReady) return json({ error: "not-configured" }, 503);
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const target = parseTarget(b.target);
  const mode = b.mode === "draft" ? "draft" : "chat";
  const message = typeof b.message === "string" ? b.message.trim().slice(0, 4000) : "";
  const plan = typeof b.plan === "string" ? b.plan.slice(0, 20000) : "";
  if (!target || (mode === "chat" && !message)) return json({ error: "bad-request" }, 400);

  const scope = await targetName(target);
  if (!scope) return json({ error: "not-found" }, 404);
  const key = targetKey(target);
  const db = createServiceClient();

  if (mode === "chat") {
    const { error } = await db.from("planning_messages").insert({ target: key, ...targetLinks(target), role: "admin", body: message, author_id: me.id });
    if (error) {
      console.error("saving planning message failed", error.message);
      return json({ error: "failed" }, 500);
    }
  }
  const { data: rows } = await db
    .from("planning_messages")
    .select("role, body")
    .eq("target", key)
    .order("id", { ascending: false })
    .limit(60)
    .returns<PlanningMessage[]>();
  const history = (rows ?? []).reverse();
  if (mode === "draft" && !history.length) return json({ error: "nothing-to-draft" }, 400);

  const usage: UsageContext = { activity: "planning", paidFor: "admin", userId: me.id, chapterId: target.kind === "chapter" ? target.id : null };
  const context = await planningContext(target, usage);
  const stream = mode === "chat" ? streamPlanningReply(scope, context, history) : streamPlanDraft(scope, context, history, plan);
  return streamToResponse(
    stream,
    async (text) => {
      if (mode !== "chat") return;
      const { error } = await db.from("planning_messages").insert({ target: key, ...targetLinks(target), role: "tutor", body: text.slice(0, 20000) });
      if (error) console.error("saving the tutor's planning reply failed", error.message);
    },
    {},
    usage,
  );
}
