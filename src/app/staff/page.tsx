import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getDictionary } from "@/lib/i18n/server";
import { createClient, getCurrentProfile, isStaff } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Staff dashboard" };

export default async function StaffPage() {
  const { t } = await getDictionary();
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/staff");
  if (!isStaff(profile)) {
    return <p className="rounded-2xl bg-amber-50 p-6 text-amber-900">{t.staffOnly}</p>;
  }

  const supabase = await createClient();
  const [{ count }, { count: tests }] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student"),
    supabase.from("exam_attempts").select("id", { count: "exact", head: true }).neq("status", "in_progress"),
  ]);

  return (
    <div>
      <h1 className="text-2xl font-bold sm:text-3xl">
        {t.welcome}, {profile.full_name || t.dashboard}
      </h1>
      <p className="mt-2 text-slate-600">{t.staffWelcome}</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">{t.students}</p>
          <p className="mt-1 text-3xl font-bold">{count ?? 0}</p>
        </div>
        <Link href="/staff/results" className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand hover:shadow-md">
          <p className="text-sm text-slate-500">{t.results}</p>
          <p className="mt-1 text-3xl font-bold">{tests ?? 0}</p>
          <p className="mt-1 text-sm text-brand">{t.allResults} →</p>
        </Link>
        <Link href="/staff/materials" className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand hover:shadow-md">
          <p className="text-sm text-slate-500">{t.materials}</p>
          <p className="mt-1 text-3xl" aria-hidden>📚</p>
          <p className="mt-1 text-sm text-brand">{t.addMaterial} →</p>
        </Link>
        <Link href="/staff/users" className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand hover:shadow-md">
          <p className="text-sm text-slate-500">{t.users}</p>
          <p className="mt-1 text-3xl" aria-hidden>👥</p>
          <p className="mt-1 text-sm text-brand">{t.roleStaff} / {t.roleAdmin} →</p>
        </Link>
      </div>
    </div>
  );
}
