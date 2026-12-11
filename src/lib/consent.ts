import "server-only";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

/** Change this when the consent wording changes, so each record says which wording was agreed to. */
export const CONSENT_VERSION = "2026-12-11";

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

/** The message the student sends their parent on WhatsApp or SMS. */
export function consentMessage(studentName: string, url: string) {
  return `Namaste! ${studentName} has signed up for Chitturi Vidyalayam's online learning site. As their parent, please open this link to read what the site does and give your consent: ${url}\n\nనమస్తే! ${studentName} చిట్టూరి విద్యాలయం ఆన్‌లైన్ లెర్నింగ్ సైట్‌లో చేరారు. తల్లి/తండ్రిగా దయచేసి ఈ లింక్ తెరిచి, వివరాలు చదివి మీ అనుమతి ఇవ్వండి: ${url}`;
}

/** wa.me wants the number with its country code and no "+". Indian numbers are kept as 10 digits. */
export const whatsappNumber = (mobile?: string | null) =>
  !mobile ? "" : /^\d{10}$/.test(mobile) ? `91${mobile}` : mobile.replace(/^\+/, "");
