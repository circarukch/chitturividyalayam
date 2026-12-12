"use server";

import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { escapeHtml, isEmailConfigured, sendEmail } from "@/lib/email";
import { studentEmailTaken } from "@/lib/login-email";
import { normalizeEmail } from "@/lib/student-details";
import { createServiceClient, isServiceConfigured } from "@/lib/supabase/admin";
import { getProfile } from "@/lib/supabase/server";

export type AddEmailState = { step: "email" | "code" | "done"; email?: string; error?: string; sentAt?: number };

/** The code waiting to be typed, kept on the login account itself (only the server can write there), so no table is needed. */
type Pending = { email: string; hash: string; expires: number; tries: number; sent: number };

const CODE_MINUTES = 10;
const MAX_TRIES = 5;
const RESEND_AFTER_MS = 60_000;

const hashCode = (userId: string, email: string, code: string) => createHash("sha256").update(`${userId}:${email}:${code}`).digest("hex");

/** Only an approved student who has no email of their own yet can add one. */
async function me() {
  const profile = await getProfile();
  if (profile?.role !== "student" || profile.status !== "approved" || !isServiceConfigured) return null;
  const db = createServiceClient();
  const { data } = await db
    .from("profiles")
    .select("student_email, parent_email, student_name")
    .eq("id", profile.id)
    .single<{ student_email: string | null; parent_email: string | null; student_name: string | null }>();
  return data && !data.student_email ? { profile, row: data, db } : null;
}

async function setPending(db: ReturnType<typeof createServiceClient>, userId: string, pending: Pending | null) {
  const { data } = await db.auth.admin.getUserById(userId);
  const meta = { ...(data.user?.app_metadata ?? {}), add_student_email: pending };
  return db.auth.admin.updateUserById(userId, { app_metadata: meta });
}

/** Step 1: email a 6-digit code to the student's email, to prove it is theirs. */
export async function sendStudentEmailCode(_prev: AddEmailState, fd: FormData): Promise<AddEmailState> {
  const ctx = await me();
  if (!ctx) return { step: "email", error: "Please log in again." };
  if (!isEmailConfigured) return { step: "email", error: "Email isn't set up on the site yet. Please contact the school." };
  const email = normalizeEmail(String(fd.get("email") ?? ""));
  if (!email) return { step: "email", error: "Please enter a valid email address." };
  if (email === ctx.row.parent_email || email === ctx.profile.email.toLowerCase())
    return { step: "email", email, error: "This is your parent's email. Please enter your own email." };
  if (await studentEmailTaken(email, ctx.profile.id))
    return { step: "email", email, error: "This email is already used by another account." };

  const { data } = await ctx.db.auth.admin.getUserById(ctx.profile.id);
  const old = data.user?.app_metadata?.add_student_email as Pending | null | undefined;
  if (old?.sent && Date.now() - old.sent < RESEND_AFTER_MS)
    return { step: "email", email, error: "We just sent a code. Please wait a minute before asking for another." };

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const now = Date.now();
  const { error } = await setPending(ctx.db, ctx.profile.id, {
    email,
    hash: hashCode(ctx.profile.id, email, code),
    expires: now + CODE_MINUTES * 60_000,
    tries: 0,
    sent: now,
  });
  if (error) {
    console.error("saving email code failed", error);
    return { step: "email", email, error: "Couldn't send the code. Please try again." };
  }
  const ok = await sendEmail({ to: email, ...codeEmail(code, ctx.row.student_name) });
  if (!ok) return { step: "email", email, error: "The email couldn't be sent. Please check the address and try again." };
  return { step: "code", email, sentAt: now };
}

/** Step 2: check the code. When it matches, the email becomes the student's email and can be used to log in. */
export async function verifyStudentEmailCode(_prev: AddEmailState, fd: FormData): Promise<AddEmailState> {
  const ctx = await me();
  if (!ctx) return { step: "email", error: "Please log in again." };
  const typed = String(fd.get("code") ?? "").replace(/\s/g, "");
  const { data } = await ctx.db.auth.admin.getUserById(ctx.profile.id);
  const p = data.user?.app_metadata?.add_student_email as Pending | null | undefined;
  if (!p) return { step: "email", error: "Please ask for a new code." };
  const back = { step: "code" as const, email: p.email };
  if (Date.now() > p.expires) return { step: "email", email: p.email, error: "The code has expired. Please ask for a new one." };
  if (p.tries >= MAX_TRIES) return { step: "email", email: p.email, error: "Too many wrong tries. Please ask for a new code." };
  if (!/^\d{6}$/.test(typed)) return { ...back, error: "Enter the 6-digit code from the email." };

  const match = timingSafeEqual(Buffer.from(hashCode(ctx.profile.id, p.email, typed)), Buffer.from(p.hash));
  if (!match) {
    await setPending(ctx.db, ctx.profile.id, { ...p, tries: p.tries + 1 });
    const left = MAX_TRIES - p.tries - 1;
    return left > 0
      ? { ...back, error: `That code is wrong. ${left} ${left === 1 ? "try" : "tries"} left.` }
      : { step: "email", email: p.email, error: "Too many wrong tries. Please ask for a new code." };
  }

  // Checked again, in case someone else took this email in the meantime.
  if (await studentEmailTaken(p.email, ctx.profile.id)) return { step: "email", email: p.email, error: "This email is already used by another account." };
  const { error } = await ctx.db.from("profiles").update({ student_email: p.email }).eq("id", ctx.profile.id).is("student_email", null);
  if (error) {
    console.error("saving student email failed", error);
    return { ...back, error: "Couldn't save the email. Please try again." };
  }
  await setPending(ctx.db, ctx.profile.id, null);
  revalidatePath("/profile");
  revalidatePath("/admin");
  return { step: "done", email: p.email };
}

function codeEmail(code: string, studentName: string | null) {
  const hi = studentName ? `Hi ${studentName},` : "Hi,";
  const e = escapeHtml;
  return {
    subject: "Your code to add this email to Chitturi Vidyalayam",
    text: `${hi}

Your code to add this email to your Chitturi Vidyalayam account is:

${code}

Type it on the My profile page. It works for ${CODE_MINUTES} minutes. After that you can log in with this email too.
If you didn't ask for this, you can ignore this email.

Chitturi Vidyalayam`,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#2a2c2b;max-width:560px">
<p>${e(hi)}</p>
<p>Your code to add this email to your Chitturi Vidyalayam account is:</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px;margin:16px 0">${e(code)}</p>
<p>Type it on the My profile page. It works for ${CODE_MINUTES} minutes. After that you can log in with this email too.</p>
<p style="font-size:13px;color:#64748b">If you didn't ask for this, you can ignore this email.</p>
<p>Chitturi Vidyalayam</p>
</div>`,
  };
}
