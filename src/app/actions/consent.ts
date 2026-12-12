"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { CONSENT_VERSION, emailConsentLink, hasConsent, latestConsents, RELATIONS, type SendResult } from "@/lib/consent";
import { normalizeEmail, signUpEmailRule } from "@/lib/student-details";
import { createServiceClient, isServiceConfigured } from "@/lib/supabase/admin";
import { getProfile } from "@/lib/supabase/server";

const text = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);
const isRelation = (r: string) => RELATIONS.some((x) => x.value === r);

function back(token: string, key: string, value = "1"): never {
  redirect(`/consent/${token}?${key}=${encodeURIComponent(value)}`);
}

async function studentByToken(token: string) {
  if (!isUuid(token) || !isServiceConfigured) return null;
  const { data } = await createServiceClient()
    .from("profiles")
    .select("id, status, parent_email")
    .eq("consent_token", token)
    .eq("role", "student")
    .maybeSingle<{ id: string; status: string; parent_email: string | null }>();
  return data;
}

/** A parent agrees, on the page their child's link opens. No login: the private link is the key. */
export async function giveConsent(fd: FormData) {
  const token = text(fd, "token", 36);
  const student = await studentByToken(token);
  if (!student) back(token, "error", "This link isn't valid any more. Please ask your child to send it again from their account.");

  const parentName = text(fd, "parent_name", 100);
  const relation = text(fd, "relation", 20);
  if (parentName.length < 2) back(token, "error", "Please write your full name.");
  if (!isRelation(relation)) back(token, "error", "Please choose how you are related to the student.");
  if (fd.get("adult") !== "on" || fd.get("agree") !== "on") back(token, "error", "Please tick both boxes to give consent.");

  const h = await headers();
  const db = createServiceClient();
  // A new consent replaces any earlier one still in force.
  await db.from("parent_consents").update({ withdrawn_at: new Date().toISOString() }).eq("student_id", student.id).is("withdrawn_at", null);
  const { error } = await db.from("parent_consents").insert({
    student_id: student.id,
    parent_name: parentName,
    relation,
    method: "online",
    consent_version: CONSENT_VERSION,
    parent_email: student.parent_email,
    ip: (h.get("x-forwarded-for") ?? "").split(",")[0].trim().slice(0, 64) || null,
    user_agent: (h.get("user-agent") ?? "").slice(0, 300) || null,
  });
  if (error) {
    console.error("saving consent failed", error);
    back(token, "error", "Something went wrong. Please try again.");
  }
  revalidatePath("/admin");
  back(token, "done");
}

/** A parent withdraws consent. The student's access is paused until an admin looks at it again. */
export async function withdrawConsent(fd: FormData) {
  const token = text(fd, "token", 36);
  const student = await studentByToken(token);
  if (!student) back(token, "error", "This link isn't valid any more.");
  if (fd.get("confirm") !== "on") back(token, "error", "Please tick the box to confirm you want to withdraw consent.");

  const db = createServiceClient();
  const { error } = await db
    .from("parent_consents")
    .update({ withdrawn_at: new Date().toISOString() })
    .eq("student_id", student.id)
    .is("withdrawn_at", null);
  if (error) {
    console.error("withdrawing consent failed", error);
    back(token, "error", "Something went wrong. Please try again.");
  }
  if (student.status === "approved") {
    await db.from("profiles").update({ status: "pending", decided_at: null, decided_by: null }).eq("id", student.id);
  }
  revalidatePath("/admin");
  back(token, "withdrawn");
}

/** An admin records consent a parent gave by phone, in person or on paper. */
export async function recordConsent(fd: FormData) {
  const me = await getProfile();
  if (me?.role !== "admin") redirect("/");
  const tab = text(fd, "tab", 20);
  const done = (msg: string): never => {
    revalidatePath("/admin");
    redirect(`/admin?${tab && tab !== "pending" ? `tab=${tab}&` : ""}msg=${encodeURIComponent(msg)}`);
  };
  const studentId = text(fd, "student_id", 36);
  const parentName = text(fd, "parent_name", 100);
  const relation = text(fd, "relation", 20);
  if (!isServiceConfigured) done("The SUPABASE_SECRET_KEY setting is missing in Vercel.");
  if (!isUuid(studentId) || parentName.length < 2 || !isRelation(relation)) done("Please fill in the parent's name and relation.");
  if (fd.get("confirmed") !== "on") done("Please tick the box to confirm the parent agreed.");

  const db = createServiceClient();
  await db.from("parent_consents").update({ withdrawn_at: new Date().toISOString() }).eq("student_id", studentId).is("withdrawn_at", null);
  const { error } = await db.from("parent_consents").insert({
    student_id: studentId,
    parent_name: parentName,
    relation,
    method: "admin",
    consent_version: CONSENT_VERSION,
    recorded_by: me.id,
    note: text(fd, "note", 300) || null,
  });
  if (error) console.error("recording consent failed", error);
  done(error ? "Couldn't save the consent. Please try again." : `Parent consent recorded for ${parentName}.`);
}

/** A student emails the consent link to their parent, optionally changing the parent's email first. */
export async function sendConsentEmail(_prev: SendResult, fd: FormData): Promise<SendResult> {
  const me = await getProfile();
  if (me?.role !== "student") return { error: "Please log in again." };
  if (!isServiceConfigured) return { error: "Email isn't set up on the site yet. Please contact the school." };
  if (hasConsent((await latestConsents([me.id])).get(me.id))) return { error: "Your parent has already given consent." };
  const email = normalizeEmail(String(fd.get("parent_email") ?? ""));
  if (!email) return { error: "Please enter your parent's email address." };
  const db = createServiceClient();
  const { data: mine } = await db.from("profiles").select("student_email").eq("id", me.id).single<{ student_email: string | null }>();
  if (email === mine?.student_email) return { error: "Please enter your parent's own email, not yours." };
  const emailProblem = signUpEmailRule(me.email, mine?.student_email ?? null, email);
  if (emailProblem) return { error: `${emailProblem} Please ask the school to change it.` };

  const { error } = await db.from("profiles").update({ parent_email: email }).eq("id", me.id);
  if (error) {
    console.error("saving parent email failed", error);
    return { error: "Couldn't save the email. Please try again." };
  }
  const sent = await emailConsentLink(me.id);
  revalidatePath("/pending");
  revalidatePath("/home");
  revalidatePath("/admin");
  return sent;
}

/** An admin emails the consent link to the parent again. */
export async function adminSendConsentEmail(fd: FormData) {
  const me = await getProfile();
  if (me?.role !== "admin") redirect("/");
  const tab = text(fd, "tab", 20);
  const studentId = text(fd, "student_id", 36);
  const sent = isUuid(studentId) ? await emailConsentLink(studentId, true) : { error: "Couldn't find this student." };
  revalidatePath("/admin");
  const msg = sent.sentTo ? `Consent email sent to ${sent.sentTo}.` : sent.error ?? "Couldn't send the email.";
  redirect(`/admin?${tab && tab !== "pending" ? `tab=${tab}&` : ""}msg=${encodeURIComponent(msg)}`);
}
