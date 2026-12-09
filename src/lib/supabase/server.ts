import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { isAuthConfigured, supabaseKey, supabaseUrl } from "./config";

export type Role = "student" | "staff" | "admin";
export type Profile = {
  id: string;
  full_name: string | null;
  role: Role;
  preferred_lang: "en" | "te";
};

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
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components can't set cookies; the proxy refreshes the session instead.
        }
      },
    },
  });
}

/** The signed-in user's profile, or null when signed out or logins are off. */
export async function getCurrentProfile(): Promise<Profile | null> {
  if (!isAuthConfigured) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, role, preferred_lang")
    .eq("id", userId)
    .single<Profile>();
  return profile ?? null;
}

export function isStaff(profile: Profile | null) {
  return profile?.role === "staff" || profile?.role === "admin";
}
