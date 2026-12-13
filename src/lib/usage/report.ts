import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Activity } from "./log";

export type Service = "claude" | "voice";

export const ACTIVITY_LABEL: Record<Activity, string> = {
  lesson: "Lessons written when first opened",
  lesson_batch: "Lessons prepared ahead (half price)",
  question: "Answers to students' questions",
  question_check: "Safety checks on questions",
  material_read: "Reading scanned study material",
  tutor_check: "Check the tutors now",
  voice_lesson: "Recording lessons in tutors' voices",
  voice_answer: "Recording answers",
  voice_intro: "Recording tutors' hello",
  voice_greeting: "Recording greetings by name",
  voice_sample: "Trying voices",
  planning: "Tutor Protocol: agreeing how lessons are taught",
  voice_break: "Recording tutors announcing breaks",
};

export type UsageRow = {
  created_at: string;
  service: Service;
  activity: Activity;
  paid_for: "admin" | "student";
  user_id: string | null;
  chapter_id: string | null;
  lang: string | null;
  tutor_id: string | null;
  input_tokens: number;
  output_tokens: number;
  cache_write_tokens: number;
  cache_read_tokens: number;
  characters: number;
  cost_usd: number;
  cost_inr: number;
  estimated: boolean;
};

export type Credit = { id: number; service: Service; kind: "balance" | "topup"; amount: number; at: string; note: string };

export const PERIODS = { "7": "Last 7 days", "30": "Last 30 days", "90": "Last 90 days", all: "All time" } as const;
export type Period = keyof typeof PERIODS;
export const isPeriod = (v: unknown): v is Period => typeof v === "string" && v in PERIODS;

const COLS =
  "created_at, service, activity, paid_for, user_id, chapter_id, lang, tutor_id, input_tokens, output_tokens, cache_write_tokens, cache_read_tokens, characters, cost_usd, cost_inr, estimated";

/** Rows come back in pages of 1,000; reads them all (enough for years at this school's size). */
async function readUsage(since: string | null): Promise<UsageRow[]> {
  const supabase = await createClient();
  const out: UsageRow[] = [];
  for (let from = 0; from < 200_000; from += 1000) {
    let q = supabase.from("ai_usage").select(COLS).order("created_at").range(from, from + 999);
    if (since) q = q.gte("created_at", since);
    const { data, error } = await q.returns<UsageRow[]>();
    if (error) throw error;
    for (const r of data ?? []) out.push({ ...r, cost_usd: Number(r.cost_usd), cost_inr: Number(r.cost_inr) });
    if (!data || data.length < 1000) break;
  }
  return out;
}

export type Names = {
  chapters: Map<string, string>;
  tutors: Map<string, string>;
  people: Map<string, { name: string; role: string }>;
};

async function readNames(): Promise<Names> {
  const supabase = await createClient();
  const [chapters, tutors, people] = await Promise.all([
    supabase
      .from("chapters")
      .select("id, number, title_en, subject:subjects(name_en, grade:grades(name))")
      .returns<{ id: string; number: number; title_en: string; subject: { name_en: string; grade: { name: string } | null } | null }[]>(),
    supabase.from("tutors").select("id, name").returns<{ id: string; name: string }[]>(),
    supabase
      .from("profiles")
      .select("id, email, full_name, student_name, role")
      .returns<{ id: string; email: string; full_name: string | null; student_name: string | null; role: string }[]>(),
  ]);
  return {
    chapters: new Map(
      (chapters.data ?? []).map((c) => [
        c.id,
        `${c.subject?.grade?.name ? `${c.subject.grade.name} · ` : ""}${c.subject?.name_en ?? ""} · Ch ${c.number} ${c.title_en}`,
      ]),
    ),
    tutors: new Map((tutors.data ?? []).map((t) => [t.id, t.name])),
    people: new Map((people.data ?? []).map((p) => [p.id, { name: p.student_name || p.full_name || p.email, role: p.role }])),
  };
}

export type Settings = { usdToInr: number };

export async function readUsageData(period: Period) {
  const supabase = await createClient();
  const since = period === "all" ? null : new Date(Date.now() - Number(period) * 86_400_000).toISOString();
  const [credits, settings, names] = await Promise.all([
    supabase.from("ai_credits").select("id, service, kind, amount, at, note").order("at", { ascending: false }).returns<Credit[]>(),
    supabase.from("usage_settings").select("usd_to_inr").eq("id", 1).maybeSingle<{ usd_to_inr: number }>(),
    readNames(),
  ]);
  if (credits.error) throw credits.error;
  const creditRows = (credits.data ?? []).map((c) => ({ ...c, amount: Number(c.amount) }));

  // Balances need everything used since the oldest latest-reading, which may be before the chosen period.
  const latest = (s: Service) => creditRows.find((c) => c.service === s && c.kind === "balance") ?? null;
  const readings = [latest("claude"), latest("voice")].filter((c) => c !== null).map((c) => c.at);
  const twoWeeksAgo = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const earliestNeeded = since === null ? null : [since, twoWeeksAgo, ...readings].sort()[0];
  const all = await readUsage(earliestNeeded);
  const rows = since ? all.filter((r) => r.created_at >= since) : all;

  return {
    rows,
    all,
    credits: creditRows,
    latest: { claude: latest("claude"), voice: latest("voice") },
    rate: Number(settings.data?.usd_to_inr ?? 90),
    names,
    since,
  };
}

/** A row's cost in rupees. */
export const inr = (r: Pick<UsageRow, "cost_usd" | "cost_inr">, rate: number) => r.cost_usd * rate + r.cost_inr;

/** Estimated balance now, for one service, in that service's own currency. */
export function balanceFor(service: Service, credits: Credit[], all: UsageRow[]) {
  const reading = credits.find((c) => c.service === service && c.kind === "balance");
  if (!reading) return null;
  const topups = credits.filter((c) => c.service === service && c.kind === "topup" && c.at > reading.at).reduce((n, c) => n + c.amount, 0);
  const spent = all
    .filter((r) => r.service === service && !r.estimated && r.created_at > reading.at)
    .reduce((n, r) => n + (service === "claude" ? r.cost_usd : r.cost_inr), 0);
  // Pace: what was spent per day over the last 14 days.
  const twoWeeks = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const recent = all
    .filter((r) => r.service === service && !r.estimated && r.created_at >= twoWeeks)
    .reduce((n, r) => n + (service === "claude" ? r.cost_usd : r.cost_inr), 0);
  const perDay = recent / 14;
  const balance = reading.amount + topups - spent;
  return { reading, topups, spent, balance, perDay, daysLeft: perDay > 0 ? Math.max(0, balance) / perDay : null };
}

type Group = { key: string; label: string; count: number; inr: number; admin: number; student: number; before: number };

/** Adds up rows by a key, in rupees, split by who caused them. */
export function groupBy(rows: UsageRow[], rate: number, keyOf: (r: UsageRow) => string | null, labelOf: (key: string) => string): Group[] {
  const map = new Map<string, Group>();
  for (const r of rows) {
    const key = keyOf(r);
    if (key === null) continue;
    const g = map.get(key) ?? { key, label: labelOf(key), count: 0, inr: 0, admin: 0, student: 0, before: 0 };
    const cost = inr(r, rate);
    g.count++;
    g.inr += cost;
    if (r.estimated) g.before += cost;
    else if (r.paid_for === "admin") g.admin += cost;
    else g.student += cost;
    map.set(key, g);
  }
  return [...map.values()].sort((a, b) => b.inr - a.inr);
}

/** Days (India time) from `from` to today, with what was spent each day. */
export function daily(rows: UsageRow[], rate: number, days: number) {
  const day = (t: number | string) => new Date(t).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const out = new Map<string, { day: string; admin: number; student: number; before: number }>();
  for (let i = days - 1; i >= 0; i--) {
    const d = day(Date.now() - i * 86_400_000);
    out.set(d, { day: d, admin: 0, student: 0, before: 0 });
  }
  for (const r of rows) {
    const d = out.get(day(r.created_at));
    if (!d) continue;
    const cost = inr(r, rate);
    if (r.estimated) d.before += cost;
    else if (r.paid_for === "admin") d.admin += cost;
    else d.student += cost;
  }
  return [...out.values()];
}

/** How many days the chart shows: the period, or for all time, since the first use (7 to 180 days). */
export function chartDays(period: Period, rows: UsageRow[]) {
  if (period !== "all") return Number(period);
  const first = rows[0] ? Date.parse(rows[0].created_at) : Date.now();
  return Math.min(180, Math.max(7, Math.ceil((Date.now() - first) / 86_400_000) + 1));
}
