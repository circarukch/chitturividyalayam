import "server-only";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient, isServiceConfigured } from "@/lib/supabase/admin";
import { escapeHtml, isEmailConfigured, sendEmail } from "@/lib/email";

/** Change this when the consent wording changes, so each record says which wording was agreed to. */
export const CONSENT_VERSION = "2026-12-11.2";

export type Relation = "mother" | "father" | "guardian";
export const RELATIONS: { value: Relation; en: string; te: string }[] = [
  { value: "mother", en: "Mother", te: "తల్లి" },
  { value: "father", en: "Father", te: "తండ్రి" },
  { value: "guardian", en: "Legal guardian", te: "సంరక్షకులు" },
];
export const relationLabel = (r: string) => RELATIONS.find((x) => x.value === r)?.en ?? r;

export type Consent = {
  id: string;
  student_id: string;
  parent_name: string;
  relation: Relation;
  method: "online" | "admin";
  agreed_at: string;
  withdrawn_at: string | null;
};
export const CONSENT_COLUMNS = "id, student_id, parent_name, relation, method, agreed_at, withdrawn_at";

/** The latest consent record for each student (consent given, or given then withdrawn). */
export async function latestConsents(studentIds: string[]): Promise<Map<string, Consent>> {
  const out = new Map<string, Consent>();
  if (!studentIds.length) return out;
  const supabase = await createClient();
  const { data } = await supabase
    .from("parent_consents")
    .select(CONSENT_COLUMNS)
    .in("student_id", studentIds)
    .order("agreed_at", { ascending: false })
    .returns<Consent[]>();
  for (const c of data ?? []) if (!out.has(c.student_id)) out.set(c.student_id, c);
  return out;
}

export const hasConsent = (c?: Consent | null) => Boolean(c && !c.withdrawn_at);

/** The full link a parent opens, on whichever address the site is being used from. */
export async function consentUrl(token: string) {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "www.chitturividyalayam.com";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}/consent/${token}`;
}

/** Sending again is allowed after this long, and only this many times in all (admins have no limit). */
const RESEND_AFTER_MS = 60_000;
const MAX_STUDENT_SENDS = 10;

export type SendResult = { sentTo?: string; error?: string };

/**
 * Emails the parent the private consent link. Students can send a limited number of times;
 * admins (byAdmin) can always send. Callers check who is asking first.
 */
export async function emailConsentLink(studentId: string, byAdmin = false): Promise<SendResult> {
  if (!isServiceConfigured) return { error: "Email isn't set up on the site yet. Please contact the school." };
  if (!isEmailConfigured) return { error: "Email isn't set up on the site yet. Please contact the school." };
  const db = createServiceClient();
  const { data: p } = await db
    .from("profiles")
    .select("consent_token, student_name, parent_name, parent_email, consent_email_sent_at, consent_emails_sent")
    .eq("id", studentId)
    .eq("role", "student")
    .maybeSingle<{
      consent_token: string;
      student_name: string | null;
      parent_name: string | null;
      parent_email: string | null;
      consent_email_sent_at: string | null;
      consent_emails_sent: number;
    }>();
  if (!p) return { error: "Couldn't find this student." };
  if (!p.parent_email) return { error: "Please add the parent's email first." };
  if (!byAdmin) {
    if (p.consent_email_sent_at && Date.now() - new Date(p.consent_email_sent_at).getTime() < RESEND_AFTER_MS)
      return { error: "The email was just sent. Please wait a minute before sending it again." };
    if (p.consent_emails_sent >= MAX_STUDENT_SENDS)
      return { error: "The email has been sent many times already. Please contact the school for help." };
  }

  const url = await consentUrl(p.consent_token);
  const ok = await sendEmail({ to: p.parent_email, ...consentEmail(p.student_name, p.parent_name, url) });
  if (!ok) return { error: "The email couldn't be sent. Please check the address and try again." };
  await db
    .from("profiles")
    .update({ consent_email_sent_at: new Date().toISOString(), consent_emails_sent: p.consent_emails_sent + 1 })
    .eq("id", studentId);
  return { sentTo: p.parent_email };
}

/** The email a parent gets, in English and Telugu. */
export function consentEmail(studentName: string | null, parentName: string | null, url: string) {
  const child = studentName ?? "Your child";
  const dear = parentName ? `Dear ${parentName},` : "Dear parent,";
  const e = escapeHtml;
  return {
    subject: `Your consent for ${child} to use Chitturi Vidyalayam`,
    text: `${dear}

${child} has signed up for Chitturi Vidyalayam's online learning site. Because they are under 18, we need a parent or guardian to agree before they can use it.

Please open this link to read what the site does, what it keeps and why, and to give your consent:
${url}

You can withdraw your consent at any time from the same link.

నమస్తే! ${child} చిట్టూరి విద్యాలయం ఆన్‌లైన్ లెర్నింగ్ సైట్‌లో చేరారు. 18 ఏళ్ల లోపు వారు కాబట్టి, తల్లి/తండ్రి లేదా సంరక్షకుల అనుమతి అవసరం. దయచేసి ఈ లింక్ తెరిచి, వివరాలు చదివి మీ అనుమతి ఇవ్వండి:
${url}

If you don't know this student, you can ignore this email.
Chitturi Vidyalayam`,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#0f172a;max-width:560px">
<p>${e(dear)}</p>
<p><strong>${e(child)}</strong> has signed up for Chitturi Vidyalayam's online learning site. Because they are under 18, we need a parent or guardian to agree before they can use it.</p>
<p>Please open the page below to read what the site does, what it keeps and why, and to give your consent. You can withdraw it at any time from the same page.</p>
<p><a href="${e(url)}" style="display:inline-block;background:#1e40af;color:#fff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:999px">Read and give consent</a></p>
<p lang="te">నమస్తే! <strong>${e(child)}</strong> చిట్టూరి విద్యాలయం ఆన్‌లైన్ లెర్నింగ్ సైట్‌లో చేరారు. 18 ఏళ్ల లోపు వారు కాబట్టి, తల్లి/తండ్రి లేదా సంరక్షకుల అనుమతి అవసరం. దయచేసి పై బటన్ నొక్కి, వివరాలు చదివి మీ అనుమతి ఇవ్వండి.</p>
<p style="font-size:13px;color:#64748b">If the button doesn't work, copy this link: ${e(url)}<br>If you don't know this student, you can ignore this email.</p>
<p>Chitturi Vidyalayam</p>
</div>`,
  };
}
