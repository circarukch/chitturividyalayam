import { PreviewBanner } from "./PreviewBanner";
import { TopBar } from "./TopBar";
import { createClient, homeFor, requireProfile } from "@/lib/supabase/server";
import { ROLE_LABELS } from "@/lib/staff";
import { viewedFor } from "@/lib/view-as";

/**
 * The Principal's and Teachers' dashboards. Their tools come later (the owner will decide what each role can do),
 * so for now this welcomes them and says so. Admins can open it from the View as tab.
 */
export async function StaffDashboard({ role }: { role: "principal" | "teacher" }) {
  const me = await requireProfile((p) => p.role === role || p.role === "admin");
  const { preview, person } = await viewedFor(role, me);
  const label = ROLE_LABELS[role];

  let name: string | null = null;
  let off = false;
  if (preview) {
    name = person?.name ?? null;
    off = Boolean(person && person.status !== "approved");
  } else {
    const supabase = await createClient();
    const { data } = await supabase.from("profiles").select("full_name").eq("id", me.id).maybeSingle<{ full_name: string | null }>();
    name = data?.full_name ?? null;
    off = me.status !== "approved";
  }

  return (
    <div className="min-h-dvh bg-slate-50">
      {preview && <PreviewBanner what={`${label} dashboard`} who={name ?? person?.email} />}
      <TopBar
        email={preview ? (person?.email ?? "") : me.email}
        label={label}
        home={preview ? `/${role}` : homeFor(me)}
        belowBanner={preview}
      />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">{label} dashboard</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Welcome{name ? `, ${name}` : ""}</h1>
        {off ? (
          <p role="alert" className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800">
            Your access to the site is switched off at the moment. Please contact the school admin.
          </p>
        ) : (
          <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold">Your dashboard is being prepared</h2>
            <p className="mt-2 text-slate-600">
              The school is setting up the tools for {role === "principal" ? "the Principal" : "teachers"}. They will appear on this page
              as soon as they are ready. You don&rsquo;t need to do anything for now.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
