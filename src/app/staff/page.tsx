import type { Metadata } from "next";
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
  const { count } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "student");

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
      </div>
    </div>
  );
}
