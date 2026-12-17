import { AdminNav } from "./AdminNav";
import { PreviewBanner } from "./PreviewBanner";
import { TopBar } from "./TopBar";
import { homeFor, requireProfile } from "@/lib/supabase/server";
import { ROLE_LABELS } from "@/lib/staff";
import { viewedFor } from "@/lib/view-as";

/**
 * The frame of the Principal's and Teachers' dashboards: the same tabs as the admin dashboard, view only.
 * Admins can open it from the View as tab to preview it.
 */
export async function StaffShell({ role, children }: { role: "principal" | "teacher"; children: React.ReactNode }) {
  const me = await requireProfile((p) => p.role === role || p.role === "admin");
  const { preview, person } = await viewedFor(role, me);
  const label = ROLE_LABELS[role];
  const name = preview ? (person?.name ?? null) : (me.name ?? null);
  const off = preview ? Boolean(person && person.status !== "approved") : me.status !== "approved";

  return (
    <div className="min-h-dvh bg-slate-50">
      {preview && <PreviewBanner what={`${label} dashboard`} who={name ?? person?.email} />}
      <TopBar
        email={preview ? (person?.email ?? "") : me.email}
        label={label}
        home={preview ? `/${role}` : homeFor(me)}
        belowBanner={preview}
      />
      {off ? (
        <main className="mx-auto max-w-5xl px-4 py-8">
          <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800">
            Your access to the site is switched off at the moment. Please contact the school admin.
          </p>
        </main>
      ) : (
        <>
          <AdminNav base={`/${role}`} readOnly />
          <p className="border-b border-slate-200 bg-slate-100">
            <span className="mx-auto block max-w-5xl px-4 py-2 text-sm text-slate-600">
              <span className="font-semibold text-slate-800">View only.</span> You can see everything the admins see. Only admins can add,
              change or delete anything.
            </span>
          </p>
          {children}
        </>
      )}
    </div>
  );
}
