import Link from "next/link";
import { decideGradeRequest } from "@/app/actions/grades";
import { Notice } from "@/components/admin-ui";
import { LinkPending } from "@/components/LinkPending";
import { SubmitButton } from "@/components/SubmitButton";
import { requireDashboard, type DashMode, type SearchParams } from "@/lib/dashboard";
import { allGrades, REQUEST_COLS, type GradeRequest, type GradeRequestStatus } from "@/lib/grade-access";
import { createClient } from "@/lib/supabase/server";

const TABS: { status: GradeRequestStatus; label: string }[] = [
  { status: "pending", label: "Waiting" },
  { status: "approved", label: "Access given" },
  { status: "declined", label: "Declined" },
];

type Student = { id: string; email: string; student_name: string | null; current_grade_id: string | null; school_name: string | null };

const btn = "rounded-full px-4 py-2 text-sm font-semibold";

/**
 * Students asking to study a grade other than their own. Admins give access or decline;
 * the Principal and Teachers see the same list, view only.
 */
export async function GradeRequests({ mode, searchParams }: { mode: DashMode; searchParams: SearchParams }) {
  const { base, readOnly } = await requireDashboard(mode);
  const { tab, msg } = await searchParams;
  const status: GradeRequestStatus = tab === "approved" || tab === "declined" ? tab : "pending";
  const page = `${base}/grade-requests${status === "pending" ? "" : `?tab=${status}`}`;

  const supabase = await createClient();
  const [{ data: rows }, grades, ...counts] = await Promise.all([
    supabase
      .from("grade_requests")
      .select(REQUEST_COLS)
      .eq("status", status)
      .order(status === "pending" ? "created_at" : "decided_at", { ascending: status === "pending" })
      .limit(500)
      .returns<GradeRequest[]>(),
    allGrades(),
    ...TABS.map((t) => supabase.from("grade_requests").select("id", { count: "exact", head: true }).eq("status", t.status)),
  ]);
  const requests = rows ?? [];
  const { data: people } = requests.length
    ? await supabase
        .from("profiles")
        .select("id, email, student_name, current_grade_id, school_name")
        .in("id", [...new Set(requests.map((r) => r.student_id))])
        .returns<Student[]>()
    : { data: [] as Student[] };
  const student = new Map((people ?? []).map((p) => [p.id, p]));
  const gradeName = new Map(grades.map((g) => [g.id, g.name]));
  const dateFmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Grade requests</h1>
      <p className="mt-1 text-slate-600">
        Each student sees only their current grade. When they ask to study another grade, {readOnly ? "an admin decides" : "you decide"} here.
      </p>
      <Notice msg={msg} />
      <nav className="mt-4 flex gap-2 overflow-x-auto" aria-label="Filter grade requests">
        {TABS.map((t, i) => (
          <Link
            key={t.status}
            href={`${base}/grade-requests${t.status === "pending" ? "" : `?tab=${t.status}`}`}
            aria-current={t.status === status ? "page" : undefined}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
              t.status === status ? "bg-brand text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"
            }`}
          >
            {t.label} ({counts[i].count ?? 0})
            <LinkPending />
          </Link>
        ))}
      </nav>

      {!requests.length ? (
        <p className="mt-8 text-slate-600">
          {status === "pending" ? "No student is waiting for a decision." : status === "approved" ? "No extra grades given yet." : "No declined requests."}
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {requests.map((r) => {
            const s = student.get(r.student_id);
            const asked = gradeName.get(r.grade_id) ?? "A grade that was removed";
            return (
              <li key={r.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <p className="text-lg font-semibold">
                  {s?.student_name ?? "Student"} <span className="font-normal text-slate-600">asks for</span> {asked}
                </p>
                <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-slate-500">Current grade</dt>
                    <dd className="font-medium">{gradeName.get(s?.current_grade_id ?? "") ?? "Not chosen yet"}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Current school</dt>
                    <dd className="break-words font-medium">{s?.school_name ?? "Not given"}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">{r.status === "pending" ? "Asked on" : "Decided on"}</dt>
                    <dd className="font-medium">{dateFmt.format(new Date(r.decided_at ?? r.created_at))}</dd>
                  </div>
                  <div className="sm:col-span-3">
                    <dt className="text-slate-500">Reason given</dt>
                    <dd className="break-words font-medium">{r.reason ?? "None"}</dd>
                  </div>
                  {s && (
                    <div className="sm:col-span-3">
                      <dt className="text-slate-500">Account</dt>
                      <dd className="break-all font-medium">{s.email}</dd>
                    </div>
                  )}
                </dl>
                {!readOnly && (
                  <form action={decideGradeRequest} className="mt-4 flex flex-wrap gap-2">
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="back" value={page} />
                    {r.status !== "approved" && (
                      <SubmitButton name="decision" value="approve" pendingText="Saving…" className={`${btn} bg-green-700 text-white hover:bg-green-800`}>
                        Give access
                      </SubmitButton>
                    )}
                    {r.grade_id !== s?.current_grade_id && (
                      <SubmitButton
                        name="decision"
                        value="current"
                        pendingText="Saving…"
                        confirm={`Press again to make ${asked} their current grade`}
                        className={`${btn} border border-slate-300 text-slate-800 hover:bg-slate-50`}
                      >
                        {r.status === "approved" ? `Make ${asked} their current grade` : `Give access and make ${asked} their current grade`}
                      </SubmitButton>
                    )}
                    {r.status !== "declined" && (
                      <SubmitButton
                        name="decision"
                        value="decline"
                        pendingText="Saving…"
                        confirm={r.status === "approved" ? "Press again to take this grade away" : undefined}
                        className={`${btn} border border-red-200 text-red-700 hover:bg-red-50`}
                      >
                        {r.status === "approved" ? "Take access away" : "Decline"}
                      </SubmitButton>
                    )}
                    {r.status !== "pending" && (
                      <SubmitButton name="decision" value="reopen" pendingText="Saving…" className={`${btn} text-brand hover:underline`}>
                        Move back to Waiting
                      </SubmitButton>
                    )}
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
