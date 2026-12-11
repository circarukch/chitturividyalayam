import type { Metadata } from "next";
import Link from "next/link";
import { decide } from "@/app/actions/admin";
import { AdminNav } from "@/components/AdminNav";
import { TopBar } from "@/components/TopBar";
import { AdminDetailsEditor } from "@/components/AdminDetailsEditor";
import { Field, input, Notice } from "@/components/admin-ui";
import { adminSendConsentEmail, recordConsent } from "@/app/actions/consent";
import { hasConsent, latestConsents, RELATIONS, relationLabel, type Consent } from "@/lib/consent";
import { createClient, requireProfile, type Status } from "@/lib/supabase/server";
import { DETAIL_COLUMNS, formatMobile, hasDetails, isPdf, type StudentDetails } from "@/lib/student-details";

export const metadata: Metadata = { title: "Admin" };

const TABS: { status: Status; label: string }[] = [
  { status: "pending", label: "Waiting" },
  { status: "approved", label: "Approved" },
  { status: "rejected", label: "Rejected" },
];

type Row = StudentDetails & { id: string; email: string; status: Status; created_at: string; decided_at: string | null };

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const me = await requireProfile((p) => p.role === "admin");
  const { tab, msg, q } = await searchParams;
  const status: Status = tab === "approved" || tab === "rejected" ? tab : "pending";
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const search = searchKey(query);

  const supabase = await createClient();
  let list = supabase
    .from("profiles")
    .select(`id, email, status, created_at, decided_at, ${DETAIL_COLUMNS}`)
    .eq("role", "student");
  // A search looks through every tab; otherwise show the chosen tab.
  if (!search) list = list.eq("status", status);
  const [{ data: listed }, ...counts] = await Promise.all([
    list
      .order("created_at", { ascending: !search && status === "pending" })
      .limit(search ? 5000 : 500)
      .overrideTypes<Row[]>(),
    ...TABS.map((t) =>
      supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student").eq("status", t.status),
    ),
  ]);
  const students = search ? (listed ?? []).filter((s) => matches(s, search)).slice(0, 100) : listed;
  const consents = await latestConsents((students ?? []).map((s) => s.id));
  const dateFmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar email={me.email} label="Admin" />
      <AdminNav current="/admin" />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-2xl font-bold sm:text-3xl">Student sign-ups</h1>
        <Notice msg={msg} />
        <form action="/admin" role="search" className="mt-4 flex gap-2">
          {status !== "pending" && <input type="hidden" name="tab" value={status} />}
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search students</span>
            <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Search by student or parent name, email or mobile number"
              autoComplete="off"
              className={`${input} py-2.5 pl-10`}
            />
          </label>
          <button className="shrink-0 rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark">Search</button>
        </form>
        <nav className="mt-4 flex gap-2 overflow-x-auto" aria-label="Filter sign-ups">
          {TABS.map((t, i) => (
            <Link
              key={t.status}
              href={t.status === "pending" ? "/admin" : `/admin?tab=${t.status}`}
              aria-current={!search && t.status === status ? "page" : undefined}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                !search && t.status === status ? "bg-brand text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"
              }`}
            >
              {t.label} ({counts[i].count ?? 0})
            </Link>
          ))}
        </nav>

        {search && (
          <p className="mt-4 text-sm text-slate-600">
            {students?.length ?? 0} {students?.length === 1 ? "student matches" : "students match"}{" "}
            <span className="font-semibold text-slate-900">&ldquo;{query}&rdquo;</span> across all tabs.{" "}
            <Link href={status === "pending" ? "/admin" : `/admin?tab=${status}`} className="font-semibold text-brand hover:underline">
              Clear search
            </Link>
          </p>
        )}
        {!students?.length ? (
          <p className="mt-8 text-slate-600">
            {search
              ? "No student matches. Check the spelling, or try part of the name, email or number."
              : status === "pending"
                ? "No one is waiting for approval."
                : `No ${status} students.`}
          </p>
        ) : (
          <ul className="mt-6 space-y-4">
            {students.map((s) => (
              <li key={s.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2 text-lg font-semibold">
                      {s.student_name ?? "Details not given yet"}
                      {search && <StatusBadge status={s.status} />}
                    </span>
                    <span className="block break-all text-sm text-slate-600">{s.email}</span>
                    <span className="text-sm text-slate-500">
                      Signed up {dateFmt.format(new Date(s.created_at))}
                      {s.details_updated_at && ` · details updated ${dateFmt.format(new Date(s.details_updated_at))}`}
                      {s.decided_at && ` · decided ${dateFmt.format(new Date(s.decided_at))}`}
                    </span>
                  </span>
                  <form action={decide} className="flex gap-2">
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="tab" value={s.status} />
                    {s.status !== "approved" &&
                      (hasConsent(consents.get(s.id)) ? (
                        <button name="decision" value="approve" className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">
                          Approve
                        </button>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-500" title="A parent must give consent first">
                          Approve (needs parent consent)
                        </span>
                      ))}
                    {s.status !== "rejected" && (
                      <button name="decision" value="reject" className="rounded-full border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
                        {s.status === "approved" ? "Remove access" : "Reject"}
                      </button>
                    )}
                  </form>
                </div>

                {hasDetails(s) ? (
                  <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto]">
                    <dl className="grid content-start gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                      {[
                        ["Student name", s.student_name],
                        ["Parent name", s.parent_name],
                        ["Parent mobile", formatMobile(s.parent_mobile)],
                        ["Parent email", s.parent_email ?? "—"],
                        ["Current school", s.school_name],
                      ].map(([k, v]) => (
                        <div key={k}>
                          <dt className="text-slate-500">{k}</dt>
                          <dd className="break-words font-medium">
                            {k === "Parent mobile" ? (
                              <a href={`tel:${s.parent_mobile}`} className="text-brand hover:underline">{v}</a>
                            ) : k === "Parent email" && s.parent_email ? (
                              <a href={`mailto:${s.parent_email}`} className="break-all text-brand hover:underline">{v}</a>
                            ) : (
                              v
                            )}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <a
                      href={`/school-id/${s.id}`}
                      target="_blank"
                      rel="noopener"
                      className="block w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-center text-sm font-medium text-brand hover:border-brand sm:w-48"
                    >
                      {isPdf(s.school_id_name) ? (
                        <span className="grid h-32 place-items-center">
                          <span>
                            <span aria-hidden className="block text-4xl">📄</span>
                            School ID (PDF)
                          </span>
                        </span>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element -- private, short-lived link
                        <img src={`/school-id/${s.id}`} alt={`School ID card of ${s.student_name}`} className="h-32 w-full object-cover" />
                      )}
                      <span className="block border-t border-slate-200 bg-white px-2 py-1.5">Open ID card</span>
                    </a>
                  </div>
                ) : (
                  <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                    This student hasn&apos;t filled in their details or uploaded a school ID card yet.
                  </p>
                )}

                <ConsentBox
                  consent={consents.get(s.id)}
                  studentId={s.id}
                  parentName={s.parent_name}
                  parentEmail={s.parent_email}
                  tab={s.status}
                  dateFmt={dateFmt}
                />

                {hasDetails(s) && (
                  <div className="mt-4">
                    <AdminDetailsEditor
                      key={s.details_updated_at ?? s.id}
                      id={s.id}
                      values={{
                        student_name: s.student_name ?? "",
                        parent_name: s.parent_name ?? "",
                        parent_mobile: s.parent_mobile ?? "",
                        parent_email: s.parent_email ?? "",
                        school_name: s.school_name ?? "",
                      }}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

const BADGES: Record<Status, string> = {
  pending: "bg-amber-100 text-amber-900",
  approved: "bg-green-100 text-green-900",
  rejected: "bg-red-100 text-red-800",
};

function StatusBadge({ status }: { status: Status }) {
  const label = TABS.find((t) => t.status === status)?.label ?? status;
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${BADGES[status]}`}>{label}</span>;
}

/** Lower case with spaces and punctuation removed, so "Ravi Kumar", "ravikumar" and "98765 43210" all compare equal. */
const squash = (v?: string | null) => (v ?? "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** What the admin typed, ready to compare. Null when it's too short to search. */
function searchKey(query: string): { text: string; digits: string } | null {
  const text = squash(query);
  if (text.length < 2) return null;
  // Mobile numbers are stored as 10 digits, so +91 or a leading 0 are ignored.
  const digits = query.replace(/^\s*\+91/, "").replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  return { text, digits };
}

/** True when the student's or parent's name, either email, the school or the mobile contains the search. */
function matches(s: Row, key: { text: string; digits: string }) {
  if (key.digits.length >= 3 && (s.parent_mobile ?? "").includes(key.digits)) return true;
  return [s.student_name, s.parent_name, s.email, s.parent_email, s.school_name].some((v) => squash(v).includes(key.text));
}

function ConsentBox({
  consent,
  studentId,
  parentName,
  parentEmail,
  tab,
  dateFmt,
}: {
  consent?: Consent;
  studentId: string;
  parentName: string | null;
  parentEmail: string | null;
  tab: Status;
  dateFmt: Intl.DateTimeFormat;
}) {
  const ok = hasConsent(consent);
  return (
    <div className={`mt-4 rounded-xl p-3 text-sm ${ok ? "bg-green-50 text-green-900" : "bg-orange-50 text-orange-900"}`}>
      {ok && consent ? (
        <p>
          ✅ <strong>Parent consent</strong> from {consent.parent_name} ({relationLabel(consent.relation).toLowerCase()}),{" "}
          {consent.method === "online" ? "given online" : "recorded by an admin"} on {dateFmt.format(new Date(consent.agreed_at))}
        </p>
      ) : (
        <p>
          ⏳ <strong>{consent?.withdrawn_at ? "Parent withdrew consent" : "No parent consent yet"}</strong>
          {consent?.withdrawn_at && ` on ${dateFmt.format(new Date(consent.withdrawn_at))}`}.{" "}
          {parentEmail ? `The consent link is emailed to ${parentEmail}.` : "The student hasn't given a parent email yet."} If the
          parent agrees by phone or in person, record it here.
        </p>
      )}
      {!ok && parentEmail && (
        <form action={adminSendConsentEmail} className="mt-2">
          <input type="hidden" name="student_id" value={studentId} />
          <input type="hidden" name="tab" value={tab} />
          <button className="rounded-full bg-white px-4 py-2 font-semibold text-brand ring-1 ring-orange-200 hover:bg-orange-100">
            📧 Email the consent link to the parent again
          </button>
        </form>
      )}
      {!ok && (
        <details className="mt-2">
          <summary className="cursor-pointer font-semibold">Record consent given by phone or in person</summary>
          <form action={recordConsent} className="mt-3 grid gap-3 rounded-lg bg-white p-3 text-slate-900 sm:grid-cols-2">
            <input type="hidden" name="student_id" value={studentId} />
            <input type="hidden" name="tab" value={tab} />
            <Field label="Parent's name">
              <input name="parent_name" required maxLength={100} defaultValue={parentName ?? ""} className={input} />
            </Field>
            <Field label="Relation">
              <select name="relation" required defaultValue="" className={input}>
                <option value="" disabled>Choose…</option>
                {RELATIONS.map((r) => (
                  <option key={r.value} value={r.value}>{r.en}</option>
                ))}
              </select>
            </Field>
            <Field label="Note (how and when)" className="sm:col-span-2">
              <input name="note" maxLength={300} placeholder="e.g. Phoned the mother on 98765 43210, 11 Dec" className={input} />
            </Field>
            <label className="flex gap-2 sm:col-span-2">
              <input type="checkbox" name="confirmed" required className="mt-0.5 size-5 shrink-0" />
              <span>I spoke to this parent (18 or older), explained what the site does and keeps, and they agreed.</span>
            </label>
            <button className="w-fit rounded-full bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark">Save consent</button>
          </form>
        </details>
      )}
    </div>
  );
}
