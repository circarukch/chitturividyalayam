import { PreviewBanner } from "@/components/PreviewBanner";
import { TopBar } from "@/components/TopBar";
import { canListen } from "@/lib/access";
import { ROLE_LABELS } from "@/lib/staff";
import { homeFor, requireProfile } from "@/lib/supabase/server";
import { getViewAs } from "@/lib/view-as";

/**
 * Students' pages (and admins looking at them) share one top bar that stays put between pages.
 * The Principal and Teachers reach only the lesson player here, from their Tutors tab (each page checks).
 */
export default async function LearnLayout({ children }: { children: React.ReactNode }) {
  const me = await requireProfile(canListen);
  // An admin who chose View as > Student sees the student's top bar, under a preview banner.
  const view = await getViewAs();
  const asStudent = view?.role === "student";
  const who = view?.person;
  return (
    <div className="min-h-dvh bg-slate-50">
      {asStudent && <PreviewBanner what="Student dashboard" who={who ? (who.name ?? who.email) : null} />}
      <TopBar
        email={asStudent ? (who?.email ?? "") : me.email}
        label={me.role === "admin" && !asStudent ? "Admin" : me.role === "student" ? undefined : ROLE_LABELS[me.role]}
        home={asStudent ? "/home" : homeFor(me)}
        profile={me.role === "student" || Boolean(asStudent && who)}
        belowBanner={asStudent}
      />
      {children}
    </div>
  );
}
