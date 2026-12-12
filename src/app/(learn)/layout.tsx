import { TopBar } from "@/components/TopBar";
import { canLearn } from "@/lib/access";
import { homeFor, requireProfile } from "@/lib/supabase/server";

/** Students' pages (and admins looking at them) share one top bar that stays put between pages. */
export default async function LearnLayout({ children }: { children: React.ReactNode }) {
  const me = await requireProfile(canLearn);
  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar email={me.email} label={me.role === "admin" ? "Admin" : undefined} home={homeFor(me)} profile={me.role === "student"} />
      {children}
    </div>
  );
}
