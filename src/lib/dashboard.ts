import "server-only";
import { requireProfile, type Profile } from "@/lib/supabase/server";

/**
 * The admin dashboard is shared by three roles. Admins use it at /admin with every tool.
 * The Principal (/principal) and Teachers (/teacher) see the same pages VIEW ONLY: every form and button that
 * adds, changes, deletes, approves, uploads or spends money is left out of the page.
 * The server also refuses those changes (each action checks for an admin) and so does the database
 * (their rules only let principals and teachers read: supabase/migrations/0014_staff_view_only.sql).
 */
export type DashMode = "admin" | "principal" | "teacher";

export type Dash = {
  mode: DashMode;
  /** Where this dashboard's pages live: /admin, /principal or /teacher. */
  base: string;
  /** True for the Principal and Teachers: show, never change. */
  readOnly: boolean;
  me: Profile;
};

/** A Principal or Teacher whose access is on: they may view the dashboard. */
export const isStaffViewer = (p: Profile) => (p.role === "principal" || p.role === "teacher") && p.status === "approved";

/** For a dashboard page: checks who may open it (admins may open all three, to preview) and says how to show it. */
export async function requireDashboard(mode: DashMode): Promise<Dash> {
  const me = await requireProfile((p) => p.role === "admin" || (mode !== "admin" && p.role === mode));
  return { mode, base: `/${mode}`, readOnly: mode !== "admin", me };
}

/** A page's search parameters, as Next.js hands them over. */
export type SearchParams = Promise<Record<string, string | string[] | undefined>>;
