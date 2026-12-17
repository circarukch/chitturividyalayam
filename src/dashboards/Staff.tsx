import { AddStaffForm } from "@/components/AddStaffForm";
import { Notice } from "@/components/admin-ui";
import { SubmitButton } from "@/components/SubmitButton";
import { changeRole, renameStaff, setStaffAccess } from "@/app/actions/staff";
import { ROLE_LABELS, STAFF_ROLES, type StaffRole } from "@/lib/staff";
import { createClient, type Status } from "@/lib/supabase/server";
import { requireDashboard, type DashMode, type SearchParams } from "@/lib/dashboard";

type Row = { id: string; email: string; role: StaffRole; status: Status; full_name: string | null; created_at: string };

const dateFmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

/** Admins add Principals, Teachers and other Admins, and change their role or access. The Principal and Teachers see the list only. */
export async function Staff({ mode, searchParams }: { mode: DashMode; searchParams: SearchParams }) {
  const { me, readOnly } = await requireDashboard(mode);
  const { msg } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, email, role, status, full_name, created_at")
    .in("role", STAFF_ROLES)
    .order("created_at", { ascending: true })
    .overrideTypes<Row[]>();
  const order: Record<StaffRole, number> = { admin: 0, principal: 1, teacher: 2 };
  const staff = (data ?? []).sort((a, b) => order[a.role] - order[b.role]);
  const count = (r: StaffRole) => staff.filter((s) => s.role === r).length;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Staff &amp; Roles</h1>
      <p className="mt-1 text-slate-600">
        {readOnly
          ? "The people who run the school on this site, and their roles. Only admins add people or change roles."
          : "Add the people who run the school on this site. They log in with their email and a code, like students, and need no approval."}{" "}
        Teachers here are real people. The AI tutors are on the Tutors tab.
      </p>
      <Notice msg={msg} />

      {!readOnly && (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
          <h2 className="text-lg font-semibold">Add a person</h2>
          <AddStaffForm />
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-semibold">
          Everyone with a staff role{" "}
          <span className="text-sm font-normal text-slate-500">
            ({STAFF_ROLES.map((r) => `${count(r)} ${ROLE_LABELS[r]}${count(r) === 1 ? "" : "s"}`).join(", ")})
          </span>
        </h2>
        <ul className="mt-3 space-y-3">
          {staff.map((s) => {
            const self = s.id === me.id;
            const off = s.status !== "approved";
            return (
              <li key={s.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
                  <div className="mr-auto min-w-0">
                    <p className="font-semibold">
                      {s.full_name ?? s.email}
                      {self && <span className="ml-2 text-sm font-normal text-slate-500">(you)</span>}
                    </p>
                    <p className="break-all text-sm text-slate-600">{s.email}</p>
                    <p className="mt-1 text-xs text-slate-500">Added {dateFmt.format(new Date(s.created_at))}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand-dark">{ROLE_LABELS[s.role]}</span>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        off ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"
                      }`}
                    >
                      {off ? "Access off" : "Active"}
                    </span>
                  </div>
                </div>
                {!readOnly && (
                <form action={renameStaff} className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <input type="hidden" name="id" value={s.id} />
                  <label className="text-sm text-slate-600" htmlFor={`name-${s.id}`}>
                    {self ? "Your name" : "Name"}
                  </label>
                  <input
                    id={`name-${s.id}`}
                    name="name"
                    defaultValue={s.full_name ?? ""}
                    placeholder={self ? "Add your name" : "Full name"}
                    required
                    minLength={2}
                    maxLength={100}
                    className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm sm:max-w-64"
                  />
                  <SubmitButton
                    pendingText="Saving…"
                    className="rounded-full border border-slate-300 px-4 py-1.5 text-sm font-semibold hover:bg-slate-50"
                  >
                    Save name
                  </SubmitButton>
                  {self && !s.full_name && (
                    <span className="w-full text-xs text-slate-500">The site greets you by this name, for example &ldquo;Hi Gagana&rdquo;.</span>
                  )}
                </form>
                )}
                {!self && !readOnly && (
                  <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
                    <form action={changeRole} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="id" value={s.id} />
                      <label className="text-sm text-slate-600" htmlFor={`role-${s.id}`}>
                        Role
                      </label>
                      <select
                        id={`role-${s.id}`}
                        name="role"
                        defaultValue={s.role}
                        className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      >
                        {STAFF_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                      <SubmitButton
                        pendingText="Saving…"
                        className="rounded-full border border-slate-300 px-4 py-1.5 text-sm font-semibold hover:bg-slate-50"
                      >
                        Save role
                      </SubmitButton>
                    </form>
                    <form action={setStaffAccess} className="sm:ml-auto">
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="access" value={off ? "on" : "off"} />
                      <SubmitButton
                        pendingText="Saving…"
                        confirm={off ? undefined : "Press again to switch off"}
                        className={
                          off
                            ? "rounded-full border border-slate-300 px-4 py-1.5 text-sm font-semibold text-green-800 hover:bg-green-50"
                            : "rounded-full border border-red-200 px-4 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50"
                        }
                      >
                        {off ? "Turn access on" : "Turn access off"}
                      </SubmitButton>
                    </form>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
