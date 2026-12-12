import "server-only";
import { createServiceClient, isServiceConfigured } from "@/lib/supabase/admin";
import { escapeHtml, isEmailConfigured, sendEmail } from "@/lib/email";

/**
 * Which account an email typed on the login page belongs to.
 *
 * - "own": it is the email an account signed up with. Supabase sends the code as usual.
 * - "linked": it is the other email (student's or parent's) of exactly one account. The site sends the code itself.
 * - "shared": it is the parent email of two or more students (brothers and sisters) and nobody signed up with it,
 *   so it can't tell which child is logging in. Each child uses their own email instead.
 * - "none": no account uses it.
 *
 * An email someone signed up with always logs into that account, even if a brother or sister lists it as their parent email.
 */
export type LoginTarget =
  | { kind: "own" }
  | { kind: "linked"; id: string; accountEmail: string; studentName: string | null }
  | { kind: "shared" }
  | { kind: "none" };

type Row = { id: string; email: string; student_email: string | null; parent_email: string | null; student_name: string | null };

export async function findLoginTarget(email: string): Promise<LoginTarget> {
  // Without the secret key the site can't look up the other email, so only sign-up emails work.
  if (!isServiceConfigured) return { kind: "own" };
  const db = createServiceClient();
  const { data: own } = await db.from("profiles").select("id").eq("email", email).limit(1);
  if (own?.length) return { kind: "own" };
  // student_email and parent_email are always saved in lower case; filter values are quoted for PostgREST.
  const quoted = `"${email.replace(/["\\]/g, "")}"`;
  const { data } = await db
    .from("profiles")
    .select("id, email, student_email, parent_email, student_name")
    .eq("role", "student")
    .or(`student_email.eq.${quoted},parent_email.eq.${quoted}`)
    .limit(10)
    .returns<Row[]>();
  const rows = data ?? [];
  // A student's own email is unique, so it always points to one account.
  const pick = rows.find((r) => r.student_email === email) ?? (rows.length === 1 ? rows[0] : null);
  if (pick) return { kind: "linked", id: pick.id, accountEmail: pick.email, studentName: pick.student_name };
  return rows.length ? { kind: "shared" } : { kind: "none" };
}

/** True when another account already signed up with this email or uses it as the student's own email. */
export async function studentEmailTaken(email: string, exceptId: string): Promise<boolean> {
  if (!isServiceConfigured) return false;
  const db = createServiceClient();
  const quoted = `"${email.replace(/["\\]/g, "")}"`;
  const { data } = await db.from("profiles").select("id").neq("id", exceptId).or(`email.eq.${quoted},student_email.eq.${quoted}`).limit(1);
  return Boolean(data?.length);
}

const RESEND_AFTER_MS = 60_000;

/**
 * Logging in with the account's other email: Supabase makes a code for the account (without emailing it),
 * and the site emails that code to the address that was typed. The code is checked by Supabase as usual.
 */
export async function sendLinkedCode(target: Extract<LoginTarget, { kind: "linked" }>, typed: string): Promise<{ error?: string }> {
  if (!isEmailConfigured) return { error: "We couldn't send the code. Please log in with the email the account was created with." };
  const db = createServiceClient();
  const { data: p } = await db.from("profiles").select("login_code_sent_at").eq("id", target.id).single<{ login_code_sent_at: string | null }>();
  if (p?.login_code_sent_at && Date.now() - new Date(p.login_code_sent_at).getTime() < RESEND_AFTER_MS) {
    return { error: "We just sent a code to this email. Please use that code, or wait a minute to get a new one." };
  }
  const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email: target.accountEmail });
  const code = data?.properties?.email_otp;
  if (error || !code) {
    console.error("generateLink failed", error);
    return { error: "We couldn't send the code. Please try again." };
  }
  const ok = await sendEmail({ to: typed, ...loginCodeEmail(code, target.studentName) });
  if (!ok) return { error: "We couldn't send the code. Please try again." };
  await db.from("profiles").update({ login_code_sent_at: new Date().toISOString() }).eq("id", target.id);
  return {};
}

export function loginCodeEmail(code: string, studentName: string | null) {
  const who = studentName ? `${studentName}'s account` : "your account";
  const e = escapeHtml;
  return {
    subject: "Your Chitturi Vidyalayam login code",
    text: `Your code to log in to ${who} on Chitturi Vidyalayam is:

${code}

Type it on the login page. It works once and only for a short time.
If you didn't try to log in, you can ignore this email.

Chitturi Vidyalayam`,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#2a2c2b;max-width:560px">
<p>Your code to log in to ${e(who)} on Chitturi Vidyalayam is:</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px;margin:16px 0">${e(code)}</p>
<p>Type it on the login page. It works once and only for a short time.</p>
<p style="font-size:13px;color:#64748b">If you didn't try to log in, you can ignore this email.</p>
<p>Chitturi Vidyalayam</p>
</div>`,
  };
}
