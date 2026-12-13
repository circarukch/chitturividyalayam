"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getProfile } from "@/lib/supabase/server";
import { parseTarget, targetKey, targetLinks } from "@/lib/teaching-plans";

const page = (key: string, msg?: string) =>
  `/admin/protocol?target=${encodeURIComponent(key)}${msg ? `&msg=${encodeURIComponent(msg)}` : ""}`;

async function adminOnly() {
  const me = await getProfile();
  if (me?.role !== "admin") redirect("/");
  return me;
}

/** Saves the agreed teaching plan. The tutor follows it the next time it writes a lesson it applies to. */
export async function savePlan(fd: FormData) {
  const me = await adminOnly();
  const target = parseTarget(fd.get("target"));
  if (!target) redirect("/admin/protocol");
  const key = targetKey(target);
  const plan = String(fd.get("plan") ?? "").replace(/\r\n/g, "\n").trim().slice(0, 20000);
  const supabase = await createClient();
  const { error } = await supabase
    .from("teaching_plans")
    .upsert({ target: key, ...targetLinks(target), plan, updated_by: me.id, updated_at: new Date().toISOString() });
  if (error) console.error("savePlan failed", error.message);
  revalidatePath("/admin/protocol");
  redirect(
    page(
      key,
      error
        ? "Couldn't save the plan. Has the planning SQL been run in Supabase?"
        : plan
          ? "Plan saved. The tutor follows it the next time it writes a lesson. Lessons already written stay as they are until you rewrite them."
          : "Plan cleared. The tutor goes back to its usual way of teaching for new lessons.",
    ),
  );
}

/** Deletes the planning discussion for one chapter, subject or "every lesson" (the saved plan stays). */
export async function clearDiscussion(fd: FormData) {
  await adminOnly();
  const target = parseTarget(fd.get("target"));
  if (!target) redirect("/admin/protocol");
  const key = targetKey(target);
  const supabase = await createClient();
  const { error } = await supabase.from("planning_messages").delete().eq("target", key);
  if (error) console.error("clearDiscussion failed", error.message);
  revalidatePath("/admin/protocol");
  redirect(page(key, error ? "Couldn't clear the discussion." : "Discussion cleared. The saved plan is unchanged."));
}
