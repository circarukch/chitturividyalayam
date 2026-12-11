import type { Metadata } from "next";
import Link from "next/link";
import { decide } from "@/app/actions/admin";
import { AdminNav } from "@/components/AdminNav";
import { TopBar } from "@/components/TopBar";
import { AdminDetailsEditor } from "@/components/AdminDetailsEditor";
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
  const { tab } = await searchParams;
  const status: Status = tab === "approved" || tab === "rejected" ? tab : "pending";

  const supabase = await createClient();
  const [{ data: students }, ...counts] = await Promise.all([
    supabase
      .from("profiles")
      .select(`id, email, status, created_at, decided_at, ${DETAIL_COLUMNS}`)
      .eq("role", "student")
      .eq("status", status)
      .order("created_at", { ascending: status === "pending" })
      .limit(500)
      .overrideTypes<Row[]>(),
    ...TABS.map((t) =>
      supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student").eq("status", t.status),
    ),
  ]);
  const dateFmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar email={me.email} label="Admin" />
      <AdminNav current="/admin" />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-2xl font-bold sm:text-3xl">Student sign-ups</h1>
        <nav className="mt-4 flex gap-2 overflow-x-auto" aria-label="Filter sign-ups">
          {TABS.map((t, i) => (
            <Link
              key={t.status}
              href={t.status === "pending" ? "/admin" : `/admin?tab=${t.status}`}
              aria-current={t.status === status ? "page" : undefined}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                t.status === status ? "bg-brand text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"
              }`}
            >
              {t.label} ({counts[i].count ?? 0})
            </Link>
          ))}
        </nav>

        {!students?.length ? (
          <p className="mt-8 text-slate-600">
            {status === "pending" ? "No one is waiting for approval." : `No ${status} students.`}
          </p>
        ) : (
          <ul className="mt-6 space-y-4">
            {students.map((s) => (
              <li key={s.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-lg font-semibold">{s.student_name ?? "Details not given yet"}</span>
                    <span className="block break-all text-sm text-slate-600">{s.email}</span>
                    <span className="text-sm text-slate-500">
                      Signed up {dateFmt.format(new Date(s.created_at))}
                      {s.details_updated_at && ` · details updated ${dateFmt.format(new Date(s.details_updated_at))}`}
                      {s.decided_at && ` · decided ${dateFmt.format(new Date(s.decided_at))}`}
                    </span>
                  </span>
                  <form action={decide} className="flex gap-2">
                    <input type="hidden" name="id" value={s.id} />
                    {status !== "approved" && (
                      <button name="decision" value="approve" className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">
                        Approve
                      </button>
                    )}
                    {status !== "rejected" && (
                      <button name="decision" value="reject" className="rounded-full border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
                        {status === "approved" ? "Remove access" : "Reject"}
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
                        ["Current school", s.school_name],
                      ].map(([k, v]) => (
                        <div key={k}>
                          <dt className="text-slate-500">{k}</dt>
                          <dd className="break-words font-medium">
                            {k === "Parent mobile" ? (
                              <a href={`tel:${s.parent_mobile}`} className="text-brand hover:underline">{v}</a>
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

                {hasDetails(s) && (
                  <div className="mt-4">
                    <AdminDetailsEditor
                      key={s.details_updated_at ?? s.id}
                      id={s.id}
                      values={{
                        student_name: s.student_name ?? "",
                        parent_name: s.parent_name ?? "",
                        parent_mobile: s.parent_mobile ?? "",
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
