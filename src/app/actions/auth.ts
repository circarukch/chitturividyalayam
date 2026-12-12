"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAuthConfigured } from "@/lib/supabase/config";
import { createClient, homeFor, type Profile } from "@/lib/supabase/server";
import { createServiceClient, isServiceConfigured } from "@/lib/supabase/admin";
import { TERMS_VERSION } from "@/lib/terms";
import { findLoginTarget, sendLinkedCode } from "@/lib/login-email";

export type AuthState = {
  step: "email" | "code";
  mode: "signup" | "login";
  email?: string;
  error?: string;
  /** Changes on every code sent, so the code form starts fresh each time. */
  sentAt?: number;
  /** Set when someone pressed Sign up with an email that already has an account. */
  notice?: string;
  /** Ticked "I agree to the Terms and Conditions" on the sign-up form. */
  agreed?: boolean;
};

export type VerifyState = { error?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** True when this email already finished signing up once (confirmed its first code). */
async function alreadySignedUp(email: string): Promise<boolean> {
  if (!isServiceConfigured) return false;
  try {
    const admin = createServiceClient();
    const { data } = await admin.from("profiles").select("id").eq("email", email).maybeSingle<{ id: string }>();
    if (!data) return false;
    const { data: user } = await admin.auth.admin.getUserById(data.id);
    return Boolean(user.user?.email_confirmed_at);
  } catch {
    return false;
  }
}

/** Step 1: email a one-time code. Sign up creates the account; log in only works for existing ones. */
export async function sendCode(prev: AuthState, formData: FormData): Promise<AuthState> {
  let mode: AuthState["mode"] = formData.get("mode") === "login" ? "login" : "signup";
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL.test(email)) return { step: "email", mode, email, error: "Please enter a valid email address." };
  if (!isAuthConfigured) return { step: "email", mode, email, error: "Sign-in isn't switched on yet." };
  const agreed = formData.get("terms") === "yes";
  if (mode === "signup" && !agreed) {
    return { step: "email", mode, email, error: "Please tick the box to agree to the Terms and Conditions." };
  }

  // Sign up with an email that already has an account: treat it as a log in, and say so.
  let notice: string | undefined;
  if (mode === "signup" && (await alreadySignedUp(email))) {
    mode = "login";
    notice = "You already have an account with this email, so we sent you a code to log in instead.";
  }

  // The account's other email (student's or parent's): the site sends the code to it.
  const target = await findLoginTarget(email);
  if (target.kind === "linked") {
    if (mode === "signup") notice = "This email is already linked to a student's account, so we sent you a code to log in instead.";
    const sent = await sendLinkedCode(target, email);
    if (sent.error) return { step: "email", mode, email, error: sent.error };
    return { step: "code", mode: "login", email, notice, agreed, sentAt: Date.now() };
  }
  if (mode === "login" && target.kind === "shared") {
    return {
      step: "email",
      mode,
      email,
      error: "This parent email is used by more than one student, so we can't tell whose account to open. Please log in with the student's own email.",
    };
  }
  if (mode === "login" && target.kind === "none" && isServiceConfigured) {
    return { step: "email", mode, email, error: "No account uses this email yet. Please sign up first." };
  }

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
  return { step: "code", mode, email, notice, agreed, sentAt: Date.now() };
}

/** Step 2: check the code from the email and sign in. */
export async function verifyCode(_prev: VerifyState, formData: FormData): Promise<VerifyState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const token = String(formData.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6,8}$/.test(token)) return { error: "Enter the code from your email." };
  const signingUp = formData.get("mode") === "signup";
  const agreed = formData.get("terms") === "yes";
  if (signingUp && !agreed) return { error: "Please go back and tick the box to agree to the Terms and Conditions." };

  // A code sent to the account's other email is checked against the account's sign-up email.
  let accountEmail = email;
  if (!signingUp) {
    const target = await findLoginTarget(email);
    if (target.kind === "linked") accountEmail = target.accountEmail;
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email: accountEmail, token, type: "email" });
  if (error || !data.user) return { error: "That code is wrong or has expired. Check the email or send a new code." };
  const [{ data: profile }] = await Promise.all([
    supabase.from("profiles").select("id, email, role, status").eq("id", data.user.id).maybeSingle<Profile>(),
    agreed ? recordTermsAgreement(supabase) : null,
  ]);
  // Straight to the right page, instead of via the front page and a second redirect.
  redirect(profile ? homeFor(profile) : "/");
}

/**
 * Saves the agreement on the account itself (no database change needed), then refreshes the
 * login so pages see it straight away.
 */
async function recordTermsAgreement(supabase: Awaited<ReturnType<typeof createClient>>) {
  await supabase.auth.updateUser({ data: { terms_accepted_at: new Date().toISOString(), terms_version: TERMS_VERSION } });
  await supabase.auth.refreshSession();
}

export type AgreeState = { error?: string };

/** Accounts made before the tick box (or before the terms changed) agree here once. */
export async function agreeToTerms(_prev: AgreeState, formData: FormData): Promise<AgreeState> {
  if (formData.get("terms") !== "yes") return { error: "Please tick the box to agree to the Terms and Conditions." };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/");
  await recordTermsAgreement(supabase);
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, role, status")
    .eq("id", data.user.id)
    .maybeSingle<Profile>();
  redirect(profile ? homeFor(profile) : "/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
