import type { Metadata } from "next";
import Link from "next/link";
import { decide } from "@/app/actions/admin";
import { AdminNav } from "@/components/AdminNav";
import { TopBar } from "@/components/TopBar";
import { createClient, requireProfile, type Status } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin" };

const TABS: { status: Status; label: string }[] = [
  { status: "pending", label: "Waiting" },
  { status: "approved", label: "Approved" },
  { status: "rejected", label: "Rejected" },
];

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const me = await requireProfile((p) => p.role === "admin");
  const { tab } = await searchParams;
  const status: Status = tab === "approved" || tab === "rejected" ? tab : "pending";

  const supabase = await createClient();
  const [{ data: students }, ...counts] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, status, created_at, decided_at")
      .eq("role", "student")
      .eq("status", status)
      .order("created_at", { ascending: status === "pending" })
      .limit(500),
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
          <ul className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {students.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <span className="min-w-0">
                  <span className="block break-all font-medium">{s.email}</span>
                  <span className="text-sm text-slate-500">
                    Signed up {dateFmt.format(new Date(s.created_at))}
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
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
