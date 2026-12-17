import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import { AdminDetailsEditor } from "@/components/AdminDetailsEditor";
import { StatusChanger } from "@/components/StatusChanger";
import { LinkPending } from "@/components/LinkPending";
import { AdminSearch } from "@/components/AdminSearch";
import { Field, input, Notice } from "@/components/admin-ui";
import { adminSendConsentEmail, recordConsent } from "@/app/actions/consent";
import { hasConsent, latestConsents, RELATIONS, relationLabel, type Consent } from "@/lib/consent";
import { createClient, type Status } from "@/lib/supabase/server";
import { requireDashboard, type DashMode, type SearchParams } from "@/lib/dashboard";
import { viewedFor } from "@/lib/view-as";
import { greeting } from "@/lib/greeting";
import { allGrades, REQUEST_COLS, type GradeRequest } from "@/lib/grade-access";
import { DETAIL_COLUMNS, formatMobile, hasDetails, isPdf, type StudentDetails } from "@/lib/student-details";

const TABS: { status: Status; label: string }[] = [
  { status: "pending", label: "Waiting" },
  { status: "approved", label: "Approved" },
  { status: "rejected", label: "Rejected" },
];

type Row = StudentDetails & {
  id: string;
  email: string;
  status: Status;
  created_at: string;
  decided_at: string | null;
  current_grade_id: string | null;
};

/** Student sign-ups: the first tab of the admin dashboard, and of the Principal's and Teachers' view-only dashboards. */
export async function StudentSignups({ mode, searchParams }: { mode: DashMode; searchParams: SearchParams }) {
  const { me, base, readOnly } = await requireDashboard(mode);
  // In an admin's preview of the Principal's or a Teacher's dashboard, greet the person being previewed.
  const name = readOnly && me.role === "admin" ? ((await viewedFor(mode === "admin" ? "principal" : mode, me)).person?.name ?? null) : me.name;
  const { tab, msg, q } = await searchParams;
  const status: Status = tab === "approved" || tab === "rejected" ? tab : "pending";
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const search = searchKey(query);

  const supabase = await createClient();
  let list = supabase
    .from("profiles")
    .select(`id, email, status, created_at, decided_at, current_grade_id, ${DETAIL_COLUMNS}`)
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
  const ids = (students ?? []).map((s) => s.id);
  const [consents, grades, { data: reqRows }, { count: waitingRequests }] = await Promise.all([
    latestConsents(ids),
    allGrades(),
    ids.length
      ? supabase.from("grade_requests").select(REQUEST_COLS).in("student_id", ids).eq("status", "approved").returns<GradeRequest[]>()
      : { data: [] as GradeRequest[] },
    supabase.from("grade_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);
  const gradeName = new Map(grades.map((g) => [g.id, g.name]));
  const extraGrades = (s: Row) =>
    (reqRows ?? [])
      .filter((r) => r.student_id === s.id && r.grade_id !== s.current_grade_id)
      .map((r) => gradeName.get(r.grade_id))
      .filter(Boolean)
      .join(", ");
  const dateFmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

  return (
    <>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <p data-testid="greeting" className="text-xl font-semibold text-brand-dark sm:text-2xl">{greeting(name)}</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Student sign-ups</h1>
        <Notice msg={msg} />
        {(waitingRequests ?? 0) > 0 && (
          <p className="mt-4 rounded-xl bg-orange-50 p-3 text-sm text-orange-900">
            <strong>
              {waitingRequests} {waitingRequests === 1 ? "student is" : "students are"} asking to study another grade.
            </strong>{" "}
            <Link href={`${base}/grade-requests`} className="font-semibold text-brand underline">
              {readOnly ? "See the grade requests" : "Decide on the Grade requests tab"}
            </Link>
          </p>
        )}
        <AdminSearch key={query} query={query} tab={status} base={base} />
        <nav className="mt-4 flex gap-2 overflow-x-auto" aria-label="Filter sign-ups">
          {TABS.map((t, i) => (
            <Link
              key={t.status}
              href={t.status === "pending" ? base : `${base}?tab=${t.status}`}
              aria-current={!search && t.status === status ? "page" : undefined}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                !search && t.status === status ? "bg-brand text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"
              }`}
            >
              {t.label} ({counts[i].count ?? 0})
              <LinkPending />
            </Link>
          ))}
        </nav>

        {search && (
          <p className="mt-4 text-sm text-slate-600">
            {students?.length ?? 0} {students?.length === 1 ? "student matches" : "students match"}{" "}
            <span className="font-semibold text-slate-900">&ldquo;{query}&rdquo;</span> across all tabs.{" "}
            <Link href={status === "pending" ? base : `${base}?tab=${status}`} className="font-semibold text-brand hover:underline">
              Clear search
              <LinkPending />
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
                <div className="flex flex-col items-start gap-3">
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2 text-lg font-semibold">
                      {s.student_name ?? "Details not given yet"}
                      {search && !readOnly && <StatusBadge status={s.status} />}
                    </span>
                    <span className="block break-all text-sm text-slate-600">Signed up with {s.email}</span>
                    <span className="text-sm text-slate-500">
                      Signed up {dateFmt.format(new Date(s.created_at))}
                      {s.details_updated_at && ` · details updated ${dateFmt.format(new Date(s.details_updated_at))}`}
                      {s.decided_at && ` · decided ${dateFmt.format(new Date(s.decided_at))}`}
                    </span>
                  </span>
                  {readOnly ? (
                    <StatusBadge status={s.status} />
                  ) : (
                    <StatusChanger
                      key={s.status}
                      id={s.id}
                      status={s.status}
                      name={s.student_name ?? s.email}
                      canApprove={hasConsent(consents.get(s.id))}
                    />
                  )}
                </div>

                {hasDetails(s) ? (
                  <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto]">
                    <dl className="grid content-start gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                      {[
                        ["Student name", s.student_name],
                        ["Student email", s.student_email || "None"],
                        ["Parent name", s.parent_name],
                        ["Parent mobile", formatMobile(s.parent_mobile)],
                        ["Parent email", s.parent_email ?? "—"],
                        ["Current school", s.school_name],
                        ["Current grade", gradeName.get(s.current_grade_id ?? "") ?? "Not chosen yet"],
                        ...(extraGrades(s) ? [["Extra grades", extraGrades(s)]] : []),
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
                        <img loading="lazy" decoding="async" src={`/school-id/${s.id}`} alt={`School ID card of ${s.student_name}`} className="h-32 w-full object-cover" />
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
                  readOnly={readOnly}
                />

                {hasDetails(s) && !readOnly && (
                  <div className="mt-4">
                    <AdminDetailsEditor
                      key={s.details_updated_at ?? s.id}
                      id={s.id}
                      grades={grades}
                      gradeId={s.current_grade_id}
                      values={{
                        student_name: s.student_name ?? "",
                        student_email: s.student_email ?? "",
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
    </>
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
  return [s.student_name, s.parent_name, s.email, s.student_email, s.parent_email, s.school_name].some((v) => squash(v).includes(key.text));
}

function ConsentBox({
  consent,
  studentId,
  parentName,
  parentEmail,
  tab,
  dateFmt,
  readOnly,
}: {
  consent?: Consent;
  studentId: string;
  parentName: string | null;
  parentEmail: string | null;
  tab: Status;
  dateFmt: Intl.DateTimeFormat;
  readOnly: boolean;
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
          {parentEmail ? `The consent link is emailed to ${parentEmail}.` : "The student hasn't given a parent email yet."}
          {readOnly ? "" : " If the parent agrees by phone or in person, record it here."}
        </p>
      )}
      {!ok && !readOnly && parentEmail && (
        <form action={adminSendConsentEmail} className="mt-2">
          <input type="hidden" name="student_id" value={studentId} />
          <input type="hidden" name="tab" value={tab} />
          <SubmitButton
            pendingText="Sending…"
            className="rounded-full bg-white px-4 py-2 font-semibold text-brand ring-1 ring-orange-200 hover:bg-orange-100"
          >
            Email the consent link to the parent again
          </SubmitButton>
        </form>
      )}
      {!ok && !readOnly && (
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
            <SubmitButton pendingText="Saving…" className="w-fit rounded-full bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark">
              Save consent
            </SubmitButton>
          </form>
        </details>
      )}
    </div>
  );
}
