import { redirect } from "next/navigation";

/** The tab was renamed to Tutor Protocol; old links still work. */
export default async function OldPlanningPage({ searchParams }: PageProps<"/admin/planning">) {
  const { target } = await searchParams;
  redirect(typeof target === "string" ? `/admin/protocol?target=${encodeURIComponent(target)}` : "/admin/protocol");
}
