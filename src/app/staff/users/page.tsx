import type { Metadata } from "next";
import Link from "next/link";
import { setRole } from "@/app/actions/staff";
import { getDictionary } from "@/lib/i18n/server";
import { requireStaff } from "@/lib/staff";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage() {
  const { lang, t } = await getDictionary();
  const me = await requireStaff("/staff/users");
  if (!me) return <p className="rounded-2xl bg-amber-50 p-6 text-amber-900">{t.staffOnly}</p>;
  const admin = createAdminClient();
  if (!admin) return null;

  const [{ data: profiles }, { data: authUsers }] = await Promise.all([
    admin.from("profiles").select("id, full_name, school, role, created_at").order("created_at", { ascending: false }).limit(500),
    admin.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  const emails = new Map((authUsers?.users ?? []).map((u) => [u.id, u.email ?? ""]));
  const roleLabel: Record<string, string> = { student: t.roleStudent, staff: t.roleStaff, admin: t.roleAdmin };
  const dateFmt = new Intl.DateTimeFormat(lang === "te" ? "te-IN" : "en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
  const isAdmin = me.role === "admin";

  return (
    <div>
      <Link href="/staff" className="text-sm text-brand hover:underline">← {t.dashboard}</Link>
      <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{t.users}</h1>
      {!isAdmin && <p className="mt-2 text-sm text-slate-500">{t.adminOnly}</p>}
      <ul className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
        {(profiles ?? []).map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <span className="min-w-0">
              <span className="font-medium">{p.full_name ?? "—"}</span>
              <span className="block truncate text-sm text-slate-500">
                {emails.get(p.id)}
                {p.school && ` · ${p.school}`} · {t.joined} {dateFmt.format(new Date(p.created_at))}
              </span>
            </span>
            {isAdmin && p.id !== me.id ? (
              <form action={setRole} className="flex items-center gap-2">
                <input type="hidden" name="userId" value={p.id} />
                <label className="sr-only" htmlFor={`role-${p.id}`}>{t.role}</label>
                <select id={`role-${p.id}`} name="role" defaultValue={p.role} className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm">
                  <option value="student">{t.roleStudent}</option>
                  <option value="staff">{t.roleStaff}</option>
                  <option value="admin">{t.roleAdmin}</option>
                </select>
                <button className="rounded-full border border-brand px-3 py-1.5 text-sm font-semibold text-brand">{t.change}</button>
              </form>
            ) : (
              <span className="rounded-full bg-slate-100 px-3 py-1 text-sm">{roleLabel[p.role]}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
