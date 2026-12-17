import Link from "next/link";
import { deleteCredit, saveCredit, saveRate } from "@/app/actions/usage";
import { Field, input, Notice, primaryBtn } from "@/components/admin-ui";
import { SubmitButton } from "@/components/SubmitButton";
import { LANG_NAME_EN, isLang } from "@/lib/tutors";
import { requireDashboard, type SearchParams } from "@/lib/dashboard";
import { CLAUDE_PRICES, VOICE_INR_PER_CHAR } from "@/lib/usage/pricing";
import {
  ACTIVITY_LABEL,
  balanceFor,
  chartDays,
  daily,
  groupBy,
  inr,
  isPeriod,
  PERIODS,
  readUsageData,
  type Credit,
  type Period,
  type Service,
  type UsageRow,
} from "@/lib/usage/report";

const rupees = (n: number) =>
  `₹${n.toLocaleString("en-IN", { minimumFractionDigits: n < 100 ? 2 : 0, maximumFractionDigits: n < 100 ? 2 : 0 })}`;
const dollars = (n: number) => `US$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const whole = (n: number) => Math.round(n).toLocaleString("en-IN");
const dateFmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const pct = (part: number, total: number) => (total > 0 ? `${Math.round((part / total) * 100)}%` : "0%");

const SERVICE = {
  claude: {
    name: "Anthropic (Claude)",
    does: "writes lessons and answers",
    currency: "US dollars",
    where: "platform.claude.com, then Settings, then Billing (your remaining credit balance)",
    url: "https://platform.claude.com/settings/billing",
  },
  voice: {
    name: "Sarvam AI",
    does: "records the tutors' voices",
    currency: "rupees",
    where: "dashboard.sarvam.ai, then Settings, then Billing (the amount under Credits Left)",
    url: "https://dashboard.sarvam.ai",
  },
} as const;

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-600">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
    </div>
  );
}

function Section({ title, intro, children }: { title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">{title}</h2>
      {intro && <p className="mt-1 text-sm text-slate-600">{intro}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function CreditCard({
  service,
  credits,
  all,
  rate,
  readOnly,
}: {
  service: Service;
  credits: Credit[];
  all: UsageRow[];
  rate: number;
  readOnly: boolean;
}) {
  const s = SERVICE[service];
  const b = balanceFor(service, credits, all);
  const mine = credits.filter((c) => c.service === service);
  const money = (n: number) => (service === "claude" ? `${dollars(n)} (about ${rupees(n * rate)})` : rupees(n));
  const low = b && (b.balance <= 0 || (b.daysLeft !== null && b.daysLeft < 14));
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <h3 className="font-semibold">{s.name}</h3>
      <p className="text-sm text-slate-600">Charged in {s.currency}; {s.does}.</p>
      {b ? (
        <>
          <p className="mt-3 text-sm text-slate-600">Credits available now (estimate)</p>
          <p className={`text-3xl font-bold tabular-nums ${b.balance <= 0 ? "text-red-700" : ""}`}>{money(Math.max(0, b.balance))}</p>
          <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
            <dt className="text-slate-600">Balance {readOnly ? "an admin typed" : "you typed"} in, {dateFmt.format(new Date(b.reading.at))}</dt>
            <dd className="text-right tabular-nums">{money(b.reading.amount)}</dd>
            <dt className="text-slate-600">Top-ups added since</dt>
            <dd className="text-right tabular-nums">+ {money(b.topups)}</dd>
            <dt className="text-slate-600">Credits used since</dt>
            <dd className="text-right tabular-nums">− {money(b.spent)}</dd>
            <dt className="text-slate-600">Average use per day (last 14 days)</dt>
            <dd className="text-right tabular-nums">{money(b.perDay)}</dd>
          </dl>
          <p className={`mt-3 rounded-xl p-3 text-sm ${low ? "bg-red-50 text-red-900" : "bg-slate-50 text-slate-700"}`}>
            {b.balance <= 0
              ? readOnly
                ? "The credit has probably run out. An admin needs to top up, or the tutors stop working."
                : "The credit has probably run out. Check the dashboard and top up, or the tutors stop working."
              : b.daysLeft === null
                ? "Nothing used in the last 14 days."
                : `At this pace it lasts about ${whole(b.daysLeft)} more day${Math.round(b.daysLeft) === 1 ? "" : "s"}.${low ? " Top up soon." : ""}`}
          </p>
        </>
      ) : (
        <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {readOnly ? "Not set yet by the admins." : <>Not set yet. Open {s.where} and type the amount below, so this page can show what&apos;s left.</>}
        </p>
      )}

      {!readOnly && (
      <form action={saveCredit} className="mt-4 grid gap-2 border-t border-slate-100 pt-4">
        <input type="hidden" name="service" value={service} />
        <Field label={`Amount in ${s.currency}`}>
          <input name="amount" inputMode="decimal" required placeholder={service === "claude" ? "e.g. 25.00" : "e.g. 950"} className={`${input} max-w-xs`} />
        </Field>
        <div className="flex flex-wrap items-end gap-2">
          <SubmitButton name="kind" value="balance" className={primaryBtn} pendingText="Saving…">
            Save as balance now
          </SubmitButton>
          <SubmitButton
            name="kind"
            value="topup"
            className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            pendingText="Saving…"
          >
            Add as top-up
          </SubmitButton>
        </div>
        <p className="text-xs text-slate-500">
          Balance now: the amount the dashboard shows at this moment (the report counts from here). Top-up: credit you just bought, if you
          don&apos;t want to read the balance again.{" "}
          <a href={s.url} target="_blank" rel="noreferrer" className="font-semibold text-brand underline">
            Open the {s.name} dashboard
          </a>
        </p>
      </form>
      )}

      {mine.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-semibold text-slate-700">Earlier entries ({mine.length})</summary>
          <ul className="mt-2 space-y-1">
            {mine.slice(0, 20).map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
                <span className="mr-auto">
                  {c.kind === "balance" ? "Balance" : "Top-up"} {service === "claude" ? dollars(c.amount) : rupees(c.amount)} ·{" "}
                  {dateFmt.format(new Date(c.at))}
                </span>
                {!readOnly && (
                  <form action={deleteCredit}>
                    <input type="hidden" name="id" value={c.id} />
                    <SubmitButton confirm="Press again to remove" className="text-xs font-semibold text-red-700 hover:underline" pendingText="Removing…">
                      Remove
                    </SubmitButton>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

type Day = { day: string; admin: number; student: number; before: number };

/** Spending per day as stacked bars: admins, students, and estimates from before tracking. */
function DailyChart({ days }: { days: Day[] }) {
  const max = Math.max(...days.map((d) => d.admin + d.student + d.before), 0);
  const hasBefore = days.some((d) => d.before > 0);
  const label = (day: string) => new Date(`${day}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  if (max === 0) return <p className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">Nothing was spent in this period.</p>;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-700">
        <span className="flex items-center gap-2">
          <span className="inline-block h-3 w-3 rounded-sm bg-chart-admin" aria-hidden /> Admins
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-block h-3 w-3 rounded-sm bg-chart-student" aria-hidden /> Students
        </span>
        {hasBefore && (
          <span className="flex items-center gap-2">
            <span className="inline-block h-3 w-3 rounded-sm bg-slate-300" aria-hidden /> Before tracking (estimate)
          </span>
        )}
        <span className="ml-auto text-slate-500">Highest day: {rupees(max)}</span>
      </div>
      <div className="mt-3 flex h-44 items-end gap-[2px] border-b border-slate-200" role="img" aria-label="Spending per day">
        {days.map((d) => {
          const total = d.admin + d.student + d.before;
          const h = (v: number) => `${(v / max) * 100}%`;
          return (
            <div
              key={d.day}
              className="group relative flex h-full min-w-0 flex-1 flex-col justify-end"
              title={`${label(d.day)}: ${rupees(total)} (admins ${rupees(d.admin)}, students ${rupees(d.student)}${d.before ? `, before tracking ${rupees(d.before)}` : ""})`}
            >
              {total > 0 && (
                <div className="flex flex-col gap-[2px] overflow-hidden rounded-t-[4px] group-hover:opacity-80" style={{ height: h(total) }}>
                  {d.student > 0 && <div className="bg-chart-student" style={{ flexGrow: d.student }} />}
                  {d.admin > 0 && <div className="bg-chart-admin" style={{ flexGrow: d.admin }} />}
                  {d.before > 0 && <div className="bg-slate-300" style={{ flexGrow: d.before }} />}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-xs text-slate-500">
        <span>{label(days[0].day)}</span>
        <span>{label(days[days.length - 1].day)}</span>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold text-slate-700">Show as a table</summary>
        <Table
          head={["Day", "Admins", "Students", ...(hasBefore ? ["Before tracking"] : []), "Total"]}
          rows={days
            .filter((d) => d.admin + d.student + d.before > 0)
            .reverse()
            .map((d) => [label(d.day), rupees(d.admin), rupees(d.student), ...(hasBefore ? [rupees(d.before)] : []), rupees(d.admin + d.student + d.before)])}
        />
      </details>
    </div>
  );
}

function Table({ head, rows, empty = "Nothing in this period." }: { head: string[]; rows: (string | number)[][]; empty?: string }) {
  if (!rows.length) return <p className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-slate-600">
            {head.map((h, i) => (
              <th key={h} className={`px-3 py-2 font-semibold ${i ? "text-right" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-slate-100 last:border-0">
              {r.map((c, j) => (
                <td key={j} className={`px-3 py-2 ${j ? "text-right tabular-nums" : ""}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Plain-words ideas to spend less, worked out from what was used. */
function suggestions(rows: UsageRow[], rate: number, names: Awaited<ReturnType<typeof readUsageData>>["names"], balances: { service: Service; set: boolean; daysLeft: number | null }[]) {
  const out: string[] = [];
  const live = rows.filter((r) => !r.estimated);
  const sum = (rs: UsageRow[]) => rs.reduce((n, r) => n + inr(r, rate), 0);

  for (const b of balances) {
    if (!b.set) out.push(`Type the ${SERVICE[b.service].name} balance above, so this page can warn you before the credit runs out.`);
    else if (b.daysLeft !== null && b.daysLeft < 14)
      out.push(`${SERVICE[b.service].name} credit lasts only about ${whole(b.daysLeft)} more days at the current pace. Top up before it runs out, or the tutors stop.`);
  }

  const firstOpen = live.filter((r) => r.activity === "lesson");
  if (firstOpen.length) {
    const cost = sum(firstOpen);
    out.push(
      `${firstOpen.length} lesson${firstOpen.length === 1 ? " was" : "s were"} written the moment someone first opened the chapter (${rupees(cost)}). "Prepare lessons ahead" on the Tutors tab writes them at half price, so the same lessons would have cost about ${rupees(cost / 2)}, and no student waits. Prepare each new chapter right after uploading it.`,
    );
  }

  const written = new Map<string, number>();
  for (const r of live.filter((r) => r.activity === "lesson" || r.activity === "lesson_batch"))
    written.set(`${r.chapter_id}_${r.lang}`, (written.get(`${r.chapter_id}_${r.lang}`) ?? 0) + 1);
  const rewritten = [...written.values()].filter((n) => n > 1).length;
  if (rewritten)
    out.push(
      `${rewritten} lesson${rewritten === 1 ? " was" : "s were"} written more than once (after a rewrite or a change to how the tutors teach). Each rewrite also needs new voice recordings, so rewrite only when the lesson really needs it.`,
    );

  // The same chapter recorded in more than one voice.
  const voices = new Map<string, Set<string>>();
  const voiceCost = new Map<string, number>();
  for (const r of live.filter((r) => r.activity === "voice_lesson" && r.chapter_id && r.tutor_id)) {
    const k = `${r.chapter_id}_${r.lang}`;
    voices.set(k, (voices.get(k) ?? new Set()).add(r.tutor_id!));
    voiceCost.set(k, (voiceCost.get(k) ?? 0) + inr(r, rate));
  }
  const multi = [...voices.entries()].filter(([, v]) => v.size > 1);
  if (multi.length) {
    const extra = multi.reduce((n, [k, v]) => n + ((voiceCost.get(k) ?? 0) * (v.size - 1)) / v.size, 0);
    out.push(
      `${multi.length} lesson${multi.length === 1 ? " was" : "s were"} recorded in more than one tutor's voice, about ${rupees(extra)} extra. Each tutor's voice is recorded separately, so keeping one tutor per language switched on for students saves this.`,
    );
  }

  // Languages with lessons paid for but no student using them.
  const studentLangs = new Set(live.filter((r) => r.paid_for === "student" && r.lang).map((r) => r.lang));
  for (const lang of ["en", "te", "hi"] as const) {
    const made = live.filter((r) => r.lang === lang && (r.activity === "lesson_batch" || r.activity === "lesson") && r.paid_for === "admin");
    if (made.length && !studentLangs.has(lang))
      out.push(`${LANG_NAME_EN[lang]} lessons cost ${rupees(sum(made))} to prepare, but no student used ${LANG_NAME_EN[lang]} in this period. Prepare only the languages students choose.`);
  }

  const reads = live.filter((r) => r.activity === "material_read");
  if (reads.length && sum(reads) > 20)
    out.push(
      `Reading scanned study material cost ${rupees(sum(reads))}. A PDF with real text (saved from Word or downloaded from NCERT) is read for free; only scans and photos need Claude to read them.`,
    );

  const studentRows = live.filter((r) => r.paid_for === "student" && r.user_id);
  const total = sum(studentRows);
  if (total > 50) {
    const by = groupBy(studentRows, rate, (r) => r.user_id, (id) => names.people.get(id)?.name ?? "A removed account");
    const top = by[0];
    if (top && top.inr / total > 0.3 && by.length > 2)
      out.push(
        `${top.label} caused ${pct(top.inr, total)} of all student spending (${rupees(top.inr)}). If that looks like misuse, ask me to lower the daily limit of 40 questions per student.`,
      );
  }

  const checks = live.filter((r) => r.activity === "tutor_check" || r.activity === "voice_sample");
  if (checks.length > 30) out.push(`"Check the tutors now" and trying voices were used ${checks.length} times. Each one costs a little; use them when something seems wrong.`);

  if (!out.length) out.push("Nothing to change right now. Lessons and recordings are made once and reused by every student, which keeps costs low.");
  return out;
}

/** Admins only (the owner's choice): the Principal and Teachers have no Usage & costs tab, and the database won't let them read it. */
export async function Usage({ mode, searchParams }: { mode: "admin"; searchParams: SearchParams }) {
  const { base, readOnly } = await requireDashboard(mode);
  const params = await searchParams;
  const period: Period = isPeriod(params.period) ? params.period : "30";
  const msg = typeof params.msg === "string" ? params.msg : undefined;

  let data: Awaited<ReturnType<typeof readUsageData>>;
  try {
    data = await readUsageData(period);
  } catch (err) {
    console.error("usage report failed", err);
    return (
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-2xl font-bold sm:text-3xl">Usage &amp; costs</h1>
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {readOnly
            ? "The usage report isn't available yet."
            : "The usage report isn't set up yet. Run usage.sql in Supabase (SQL Editor, New query, paste, Run), then open this tab again."}
        </p>
      </main>
    );
  }
  const { rows, all, credits, rate, names } = data;
  const cost = (rs: UsageRow[]) => rs.reduce((n, r) => n + inr(r, rate), 0);
  const tracked = rows.filter((r) => !r.estimated);
  const before = rows.filter((r) => r.estimated);
  const total = cost(rows);
  const adminCost = cost(tracked.filter((r) => r.paid_for === "admin"));
  const studentRows = tracked.filter((r) => r.paid_for === "student");
  const studentCost = cost(studentRows);
  const students = new Set(studentRows.map((r) => r.user_id).filter(Boolean)).size;
  const questions = tracked.filter((r) => r.activity === "question");
  const lessons = tracked.filter((r) => r.activity === "lesson" || r.activity === "lesson_batch");
  const voiceChars = tracked.filter((r) => r.service === "voice").reduce((n, r) => n + r.characters, 0);
  const claudeUsd = rows.reduce((n, r) => n + r.cost_usd, 0);
  const voiceInr = rows.reduce((n, r) => n + r.cost_inr, 0);

  const bClaude = balanceFor("claude", credits, all);
  const bVoice = balanceFor("voice", credits, all);
  const tips = suggestions(rows, rate, names, [
    { service: "claude", set: !!bClaude, daysLeft: bClaude?.daysLeft ?? null },
    { service: "voice", set: !!bVoice, daysLeft: bVoice?.daysLeft ?? null },
  ]);

  const days = daily(rows, rate, chartDays(period, rows));

  const split = (g: { admin: number; student: number; before: number }) => [rupees(g.admin), rupees(g.student), ...(before.length ? [rupees(g.before)] : [])];
  const splitHead = ["Admins", "Students", ...(before.length ? ["Before tracking"] : [])];

  const byActivity = groupBy(rows, rate, (r) => r.activity, (k) => ACTIVITY_LABEL[k as UsageRow["activity"]] ?? k);
  const byChapter = groupBy(rows, rate, (r) => r.chapter_id ?? (r.activity.startsWith("voice_") || r.activity === "tutor_check" ? null : "none"), (k) =>
    k === "none" ? "Not linked to a chapter" : (names.chapters.get(k) ?? "A deleted chapter"),
  );
  const byLang = groupBy(rows, rate, (r) => r.lang, (k) => (isLang(k) ? LANG_NAME_EN[k] : k));
  const byTutor = groupBy(rows, rate, (r) => r.tutor_id, (k) => names.tutors.get(k) ?? "A removed tutor");
  const byStudent = groupBy(studentRows, rate, (r) => r.user_id, (k) => names.people.get(k)?.name ?? "A removed account").slice(0, 20);
  const questionsBy = new Map<string, number>();
  for (const q of questions.filter((q) => q.user_id)) questionsBy.set(q.user_id!, (questionsBy.get(q.user_id!) ?? 0) + 1);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Usage &amp; costs</h1>
      <p className="mt-1 text-slate-600">
        What the AI tutors cost: Anthropic&apos;s Claude writes the lessons and answers, and Sarvam AI records the voices. Each lesson and
        recording is made once and then reused by every student. All amounts are shown in rupees at US$1 = ₹{rate}.
      </p>
      <Notice msg={msg} />

      <Section
        title="Credits"
        intro={
          readOnly
            ? "The admins type in the balance from the Anthropic and Sarvam dashboards now and then. This page takes off what the tutors have used since, so the balance here is an estimate."
            : "Neither Anthropic nor Sarvam lets a website read the balance, so type it in from their dashboards now and then. This page takes off what the tutors have used since, so the balance here is an estimate."
        }
      >
        <div className="grid gap-4 md:grid-cols-2">
          <CreditCard service="claude" credits={credits} all={all} rate={rate} readOnly={readOnly} />
          <CreditCard service="voice" credits={credits} all={all} rate={rate} readOnly={readOnly} />
        </div>
      </Section>

      <nav aria-label="Period" className="mt-8 flex flex-wrap gap-2">
        {(Object.keys(PERIODS) as Period[]).map((p) => (
          <Link
            key={p}
            href={`${base}/usage?period=${p}`}
            aria-current={p === period ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              p === period ? "bg-brand text-white" : "border border-slate-300 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {PERIODS[p]}
          </Link>
        ))}
      </nav>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label={`Credits used, ${PERIODS[period].toLowerCase()}`} value={rupees(total)} note={`Claude ${dollars(claudeUsd)} · Sarvam ${rupees(voiceInr)}`} />
        <Tile label="By admins" value={rupees(adminCost)} note="Uploading, preparing lessons, previews, checks" />
        <Tile label="By students" value={rupees(studentCost)} note="Lessons opened first, questions, recordings" />
        <Tile
          label="Per active student"
          value={students ? rupees(studentCost / students) : "–"}
          note={`${students} student${students === 1 ? "" : "s"} used the tutors`}
        />
        <Tile label="Average lesson" value={lessons.length ? rupees(cost(lessons) / lessons.length) : "–"} note={`${lessons.length} written`} />
        <Tile label="Average answer" value={questions.length ? rupees(cost(questions) / questions.length) : "–"} note={`${questions.length} questions answered`} />
        <Tile label="Voice recorded" value={`${whole(voiceChars / 14 / 60)} min`} note={`${whole(voiceChars)} characters, about 14 spoken per second`} />
        {before.length > 0 && <Tile label="Before tracking (estimate)" value={rupees(cost(before))} note="Worked out from saved lessons and recordings" />}
      </div>

      <Section title="Ideas to spend less">
        <ul className="space-y-2">
          {tips.map((t) => (
            <li key={t} className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
              {t}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Spending per day">
        <DailyChart days={days} />
      </Section>

      <Section title="Where the credits went">
        <Table head={["What", "Times", ...splitHead, "Total", "Share"]} rows={byActivity.map((g) => [g.label, g.count, ...split(g), rupees(g.inr), pct(g.inr, total)])} />
      </Section>

      <Section title="By chapter" intro="Lessons, answers and recordings for each chapter. Tries of voices and tutor checks aren't linked to a chapter.">
        <Table head={["Chapter", ...splitHead, "Total"]} rows={byChapter.map((g) => [g.label, ...split(g), rupees(g.inr)])} />
      </Section>

      <div className="grid gap-x-6 md:grid-cols-2">
        <Section title="By language">
          <Table head={["Language", "Total", "Share"]} rows={byLang.map((g) => [g.label, rupees(g.inr), pct(g.inr, total)])} />
        </Section>
        <Section title="By tutor" intro="Recordings in each tutor's voice, and the answers they gave.">
          <Table head={["Tutor", "Total", "Share"]} rows={byTutor.map((g) => [g.label, rupees(g.inr), pct(g.inr, total)])} />
        </Section>
      </div>

      <Section title="By student" intro="The 20 students whose learning cost the most in this period.">
        <Table
          head={["Student", "Questions", "Total"]}
          rows={byStudent.map((g) => [g.label, questionsBy.get(g.key) ?? 0, rupees(g.inr)])}
          empty="No student used the tutors in this period."
        />
      </Section>

      <Section title="How these numbers are worked out">
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
          <p>
            Every request to Claude and every new recording is saved with its size and cost. Claude Opus 5.5 costs US$
            {CLAUDE_PRICES["claude-opus-5-5"].input} per million tokens read and US${CLAUDE_PRICES["claude-opus-5-5"].output} per million
            written (a token is about 4 English letters), with lessons prepared ahead at half price. Sarvam&apos;s Bulbul v3 voice costs ₹
            {VOICE_INR_PER_CHAR * 10_000} per 10,000 characters. Prices are before GST and taxes, so your invoices can be a little higher.
          </p>
          <p>
            Tracking started when this tab went live. &quot;Before tracking&quot; amounts are estimates from the lessons, answers and
            recordings saved earlier; lessons and recordings of chapters deleted since can&apos;t be counted.
          </p>
          {!readOnly && (
          <form action={saveRate} className="flex flex-wrap items-end gap-2 pt-2">
            <Field label="Rupees for one US dollar">
              <input name="rate" inputMode="decimal" defaultValue={rate} className={`${input} w-32`} />
            </Field>
            <SubmitButton className={primaryBtn} pendingText="Saving…">
              Save rate
            </SubmitButton>
          </form>
          )}
        </div>
      </Section>
    </main>
  );
}
