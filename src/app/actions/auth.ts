"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAuthConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export type AuthState = {
  step: "email" | "code";
  mode: "signup" | "login";
  email?: string;
  error?: string;
  /** Changes on every code sent, so the code form starts fresh each time. */
  sentAt?: number;
};

export type VerifyState = { error?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Step 1: email a one-time code. Sign up creates the account; log in only works for existing ones. */
export async function sendCode(prev: AuthState, formData: FormData): Promise<AuthState> {
  const mode = formData.get("mode") === "login" ? "login" : "signup";
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL.test(email)) return { step: "email", mode, email, error: "Please enter a valid email address." };
  if (!isAuthConfigured) return { step: "email", mode, email, error: "Sign-in isn't switched on yet." };

  const supabase = await createClient();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: mode === "signup",
      // Used when the email has a link instead of (or as well as) a code.
      emailRedirectTo: `${origin}/auth/callback`,
    },
  });
  if (error) {
    // Shows up in Vercel's runtime logs, so email setup problems can be traced.
    console.error("signInWithOtp failed", { status: error.status, code: error.code, message: error.message });
    if (mode === "login" && /signups? not allowed|user not found/i.test(error.message)) {
      return { step: "email", mode, email, error: "No account uses this email yet. Please sign up first." };
    }
    if (error.status === 429) {
      return { step: "email", mode, email, error: "We've sent several codes to this address recently. Please use the latest code in your inbox or spam folder, or try again in a few minutes." };
    }
    return { step: "email", mode, email, error: "We couldn't send the code. Please try again." };
  }
  return { step: "code", mode, email, sentAt: Date.now() };
}

/** Step 2: check the code from the email and sign in. */
export async function verifyCode(_prev: VerifyState, formData: FormData): Promise<VerifyState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const token = String(formData.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6,8}$/.test(token)) return { error: "Enter the code from your email." };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { error: "That code is wrong or has expired. Check the email or send a new code." };
  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
