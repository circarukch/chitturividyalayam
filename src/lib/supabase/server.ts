import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { supabaseKey, supabaseUrl } from "./config";
import { sessionOnly } from "./cookies";

export type Role = "admin" | "student";
export type Status = "pending" | "approved" | "rejected";
export type Profile = { id: string; email: string; role: Role; status: Status };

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

/** The signed-in user's profile, or null when signed out. */
export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, role, status")
    .eq("id", userId)
    .single<Profile>();
  return profile ?? null;
}

/** Where a signed-in user belongs. */
export function homeFor(profile: Profile) {
  if (profile.role === "admin") return "/admin";
  return profile.status === "approved" ? "/home" : "/pending";
}

/** Sends users who don't belong on a page to the right place. */
export async function requireProfile(allowed: (p: Profile) => boolean): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect("/");
  if (!allowed(profile)) redirect(homeFor(profile));
  return profile;
}
