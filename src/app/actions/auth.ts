"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LANG_COOKIE } from "@/lib/i18n/server";
import { isAuthConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; message?: string };

function safeNext(value: FormDataEntryValue | null) {
  const next = typeof value === "string" ? value : "";
  // Only allow redirects inside this site.
  return next.startsWith("/") && !next.startsWith("//") ? next : "/learn";
}

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!isAuthConfigured) return { error: "Logins are not switched on yet." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (error) return { error: error.message };

  // Use the language saved on the profile for this device too.
  const { data: profile } = await supabase
    .from("profiles")
    .select("preferred_lang")
    .eq("id", data.user.id)
    .single();
  if (profile?.preferred_lang) {
    (await cookies()).set(LANG_COOKIE, profile.preferred_lang, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }
  redirect(safeNext(formData.get("next")));
}

export async function signup(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!isAuthConfigured) return { error: "Logins are not switched on yet." };
  const supabase = await createClient();
  const lang = (await cookies()).get(LANG_COOKIE)?.value === "te" ? "te" : "en";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const { data, error } = await supabase.auth.signUp({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    options: {
      emailRedirectTo: siteUrl ? `${siteUrl}/auth/confirm` : undefined,
      // Read by the database trigger that creates the profile. Role is always "student" here.
      data: {
        full_name: String(formData.get("full_name") ?? "").trim(),
        school: String(formData.get("school") ?? "").trim(),
        preferred_lang: lang,
      },
    },
  });
  if (error) return { error: error.message };
  if (data.session) redirect("/learn");
  return { message: "check-email" };
}

export async function logout() {
  if (isAuthConfigured) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}
