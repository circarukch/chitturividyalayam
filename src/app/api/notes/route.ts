import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { json, learner } from "@/lib/tutor-server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Saves one of a student's note boxes for a chapter ("comment" or "doubt"), as they type.
 * Also called as a beacon when the page is closed, so the body may arrive as plain text.
 */
export async function POST(request: NextRequest) {
  const me = await learner();
  if (!me) return json({ error: "login-required" }, 401);
  let b: Record<string, unknown>;
  try {
    b = JSON.parse(await request.text());
  } catch {
    return json({ error: "bad-request" }, 400);
  }
  const { chapterId, kind, body } = b;
  if (typeof chapterId !== "string" || !UUID.test(chapterId) || (kind !== "comment" && kind !== "doubt") || typeof body !== "string")
    return json({ error: "bad-request" }, 400);

  const supabase = await createClient();
  const { error } = await supabase.from("lesson_notes").upsert({
    user_id: me.id,
    chapter_id: chapterId,
    kind,
    body: body.slice(0, 5000),
    updated_at: new Date().toISOString(),
  });
  if (error) {
    console.error("lesson note not saved", error.message);
    return json({ error: "not-saved" }, 500);
  }
  return json({ ok: true });
}
