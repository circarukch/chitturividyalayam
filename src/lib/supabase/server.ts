import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { supabaseKey, supabaseUrl } from "./config";
import { sessionOnly } from "./cookies";
import { TERMS_HEADER, USER_HEADER } from "./user-header";
import { TERMS_VERSION } from "@/lib/terms";

export type Role = "admin" | "student" | "principal" | "teacher";
export type Status = "pending" | "approved" | "rejected";
/** `name` is the student's name or the staff member's full name (null until they give one). */
export type Profile = { id: string; email: string; role: Role; status: Status; name?: string | null };

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, sessionOnly(options));
          }
        } catch {
          // Server Components can't set cookies; the proxy refreshes the session instead.
        }
      },
    },
  });
}

/**
 * The signed-in user's profile, or null when signed out. Asked once per request, however many
 * parts of the page need it. The proxy has already checked the login, so its user id is reused;
 * database rules still only return a profile this login is allowed to see.
 */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  let userId = (await headers()).get(USER_HEADER);
  if (!userId) {
    const { data } = await supabase.auth.getClaims();
    userId = typeof data?.claims?.sub === "string" ? data.claims.sub : null;
  }
  if (!userId) return null;
  const { data } = await supabase
    .from("profiles")
    .select("id, email, role, status, student_name, full_name")
    .eq("id", userId)
    .maybeSingle<Profile & { student_name: string | null; full_name: string | null }>();
  if (!data) return null;
  const { student_name, full_name, ...profile } = data;
  return { ...profile, name: student_name ?? full_name ?? null };
});

/** Where a signed-in user belongs. */
export function homeFor(profile: Profile) {
  if (profile.role === "admin") return "/admin";
  if (profile.role === "principal") return "/principal";
  if (profile.role === "teacher") return "/teacher";
  return profile.status === "approved" ? "/home" : "/pending";
}

/** True when the signed-in user has agreed to the current Terms and Conditions. */
export const hasAgreedToTerms = cache(async (): Promise<boolean> => {
  const h = await headers();
  if (h.get(USER_HEADER)) return h.get(TERMS_HEADER) === TERMS_VERSION;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return (data?.claims?.user_metadata as { terms_version?: unknown } | undefined)?.terms_version === TERMS_VERSION;
});

/**
 * Sends users who don't belong on a page to the right place. Anyone who hasn't agreed to the
 * current Terms and Conditions (for example accounts made before the tick box) is asked once first.
 */
export async function requireProfile(allowed: (p: Profile) => boolean): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect("/");
  if (!(await hasAgreedToTerms())) redirect("/agree");
  if (!allowed(profile)) redirect(homeFor(profile));
  return profile;
}
