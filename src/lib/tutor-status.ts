import "server-only";
import { aiProblem, aiProblemForAdmin } from "@/lib/ai/errors";
import { escapeHtml, sendEmail } from "@/lib/email";
import { createServiceClient, isServiceConfigured } from "@/lib/supabase/admin";

/**
 * Small notes the tutors keep for the admin, saved as JSON files in the private "tutor-audio"
 * storage bucket (folder _admin/), so no database change is needed:
 * - the last problem with Claude or with the voices, shown on the Tutors tab;
 * - the lessons being prepared ahead in a batch.
 */
const BUCKET = "tutor-audio";
const FOLDER = "_admin";

export type Service = "claude" | "voice";
export type Problem = { at: string; message: string; emailed_at?: string };

async function readJson<T>(name: string): Promise<T | null> {
  if (!isServiceConfigured) return null;
  const { data, error } = await createServiceClient().storage.from(BUCKET).download(`${FOLDER}/${name}`);
  if (error || !data) return null;
  try {
    return JSON.parse(await data.text()) as T;
  } catch {
    return null;
  }
}

async function writeJson(name: string, value: unknown) {
  if (!isServiceConfigured) return;
  const { error } = await createServiceClient()
    .storage.from(BUCKET)
    .upload(`${FOLDER}/${name}`, Buffer.from(JSON.stringify(value)), {
      upsert: true,
      contentType: "application/json",
      cacheControl: "0",
    });
  if (error) console.error("saving tutor note failed", name, error);
}

async function removeJson(name: string) {
  if (!isServiceConfigured) return;
  await createServiceClient().storage.from(BUCKET).remove([`${FOLDER}/${name}`]);
}

export const readProblem = (service: Service) => readJson<Problem>(`problem-${service}.json`);
export const clearProblem = (service: Service) => removeJson(`problem-${service}.json`);

/** Emails admins at most this often about the same kind of problem. */
const EMAIL_EVERY_MS = 6 * 60 * 60 * 1000;

const SERVICE_NAME: Record<Service, string> = { claude: "Claude (lessons and answers)", voice: "Sarvam AI (tutor voices)" };

/**
 * Notes a problem for the admin's Tutors tab and, at most every 6 hours, emails the admins.
 * Never throws: a student's page must not break because the note couldn't be saved.
 */
export async function reportProblem(service: Service, message: string) {
  try {
    const before = await readProblem(service);
    const now = new Date();
    const lastEmail = before?.emailed_at ? Date.parse(before.emailed_at) : 0;
    const emailNow = now.getTime() - lastEmail > EMAIL_EVERY_MS;
    const note: Problem = { at: now.toISOString(), message, emailed_at: emailNow ? now.toISOString() : before?.emailed_at };
    await writeJson(`problem-${service}.json`, note);
    if (emailNow) await emailAdmins(service, message);
  } catch (err) {
    console.error("reporting a tutor problem failed", err);
  }
}

/** For a failed Claude call: notes it for the admin unless it was only a short busy moment. */
export async function reportClaudeError(err: unknown) {
  console.error("Claude request failed", err);
  if (aiProblem(err) !== "busy") await reportProblem("claude", aiProblemForAdmin(err));
}

async function emailAdmins(service: Service, message: string) {
  const { data } = await createServiceClient().from("profiles").select("email").eq("role", "admin").returns<{ email: string }[]>();
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://chitturividyalayam.vercel.app";
  const subject = `AI tutors need attention: ${SERVICE_NAME[service]}`;
  const text = `Students could not use the AI tutors just now because of a problem with ${SERVICE_NAME[service]}.\n\n${message}\n\nOpen the Tutors tab to check: ${site}/admin/tutors\n\nYou'll get at most one of these emails every 6 hours.`;
  const html = `<p>Students could not use the AI tutors just now because of a problem with <strong>${escapeHtml(SERVICE_NAME[service])}</strong>.</p><p>${escapeHtml(message)}</p><p><a href="${site}/admin/tutors">Open the Tutors tab</a> and press <strong>Check the tutors now</strong> after fixing it.</p><p style="color:#666">You'll get at most one of these emails every 6 hours.</p>`;
  for (const { email } of data ?? []) await sendEmail({ to: email, subject, text, html });
}

/** Lessons sent to Anthropic in one batch, to be written ahead of time at half price. */
export type LessonBatch = { id: string; tag: string; created_at: string; count: number; by: string; items?: string[] };
export type BatchSummary = { finished_at: string; saved: number; failed: number; problem?: string; failed_items?: string[] };
type BatchNotes = { pending: LessonBatch[]; last?: BatchSummary };

export const readBatches = async (): Promise<BatchNotes> => (await readJson<BatchNotes>("batches.json")) ?? { pending: [] };
export const writeBatches = (notes: BatchNotes) => writeJson("batches.json", notes);
