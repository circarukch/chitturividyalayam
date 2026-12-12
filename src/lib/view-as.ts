import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createClient, getProfile, type Profile } from "@/lib/supabase/server";

/**
 * "View as": an admin opens the Student, Teacher or Principal dashboard to check how it works,
 * without logging in as that person. The choice lives in a cookie for this browser session only.
 * It never changes who is logged in: every save still runs as the admin, and the preview pages
 * switch off the forms that would change the viewed person's account.
 */
export const VIEW_AS_COOKIE = "cv-view-as";
export const VIEW_ROLES = ["student", "teacher", "principal"] as const;
export type ViewRole = (typeof VIEW_ROLES)[number];
export const VIEW_HOME: Record<ViewRole, string> = { student: "/home", teacher: "/teacher", principal: "/principal" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function encodeViewAs(role: ViewRole, id?: string) {
  return id && UUID.test(id) ? `${role}:${id}` : role;
}

/** The person being viewed (when the admin picked one) and how to name them. */
export type Viewed = {
  role: ViewRole;
  person: (Profile & { name: string | null }) | null;
};

function parse(raw: string | undefined): { role: ViewRole; id?: string } | null {
  if (!raw) return null;
  const [role, id] = raw.split(":");
  if (!VIEW_ROLES.includes(role as ViewRole)) return null;
  return { role: role as ViewRole, id: id && UUID.test(id) ? id : undefined };
}

/** What the admin chose on the View as tab, or null when they aren't previewing (or aren't an admin). */
export const getViewAs = cache(async (): Promise<Viewed | null> => {
  const me = await getProfile();
  if (me?.role !== "admin") return null;
  const choice = parse((await cookies()).get(VIEW_AS_COOKIE)?.value);
  if (!choice) return null;
  if (!choice.id) return { role: choice.role, person: null };
  // Admins may read every profile (database rules), so the normal login is enough.
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, email, role, status, student_name, full_name")
    .eq("id", choice.id)
    .eq("role", choice.role)
    .maybeSingle<Profile & { student_name: string | null; full_name: string | null }>();
  if (!data) return { role: choice.role, person: null };
  const { student_name, full_name, ...p } = data;
  return { role: choice.role, person: { ...p, name: student_name ?? full_name ?? null } };
});

/**
 * For a page of one role's dashboard: whose page to show. Returns the logged-in person on their own page,
 * or, for an admin, the person they chose on View as (null when they chose "any" one).
 */
export async function viewedFor(role: ViewRole, me: Profile): Promise<{ preview: boolean; person: Viewed["person"] }> {
  if (me.role !== "admin") return { preview: false, person: null };
  const v = await getViewAs();
  return { preview: true, person: v?.role === role ? v.person : null };
}

/** True when an admin should see admin links and tools on a student page (not while previewing it as a student). */
export async function showAdminTools(me: Profile) {
  return me.role === "admin" && (await getViewAs())?.role !== "student";
}
