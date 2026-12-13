import "server-only";
import { createServiceClient, isServiceConfigured } from "@/lib/supabase/admin";

/**
 * Teaching plans agreed between an admin and the AI tutor on the Tutor planning tab.
 * One plan for every lesson, one per subject and one per chapter; a lesson follows all that apply.
 */
export type PlanTarget = { kind: "all" } | { kind: "subject"; id: string } | { kind: "chapter"; id: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const targetKey = (t: PlanTarget) => (t.kind === "all" ? "all" : `${t.kind}:${t.id}`);

export function parseTarget(raw: unknown): PlanTarget | null {
  if (raw === "all") return { kind: "all" };
  if (typeof raw !== "string") return null;
  const [kind, id] = raw.split(":");
  if ((kind === "subject" || kind === "chapter") && id && UUID.test(id)) return { kind, id };
  return null;
}

/** The columns that tie a plan or message to its subject or chapter (so it goes if they are deleted). */
export const targetLinks = (t: PlanTarget) => ({
  subject_id: t.kind === "subject" ? t.id : null,
  chapter_id: t.kind === "chapter" ? t.id : null,
});

export type AgreedPlan = { label: string; text: string };

/** The plans a chapter's lesson follows, broadest first. Empty when none are saved (or the table isn't there yet). */
export async function plansForChapter(chapterId: string, subjectId: string): Promise<AgreedPlan[]> {
  if (!isServiceConfigured) return [];
  const keys = ["all", `subject:${subjectId}`, `chapter:${chapterId}`];
  const { data, error } = await createServiceClient()
    .from("teaching_plans")
    .select("target, plan")
    .in("target", keys)
    .returns<{ target: string; plan: string }[]>();
  if (error) {
    console.error("reading teaching plans failed", error.message);
    return [];
  }
  const label: Record<string, string> = {
    all: "For every lesson",
    [keys[1]]: "For every chapter of this subject",
    [keys[2]]: "For this chapter",
  };
  return keys
    .map((k) => data?.find((d) => d.target === k))
    .filter((d): d is { target: string; plan: string } => Boolean(d?.plan.trim()))
    .map((d) => ({ label: label[d.target], text: d.plan.trim() }));
}
