import type { Metadata } from "next";
import Link from "next/link";
import { LogoutButton } from "@/components/LogoutButton";
import { SplitScreen } from "@/components/SplitScreen";
import { StudentDetailsForm } from "@/components/StudentDetailsForm";
import { ConsentEmailForm } from "@/components/ConsentEmailForm";
import { hasConsent, latestConsents, relationLabel } from "@/lib/consent";
import { createClient, requireProfile } from "@/lib/supabase/server";
import { greeting } from "@/lib/greeting";
import { allGrades, gradeAccess } from "@/lib/grade-access";
import { DETAIL_COLUMNS, formatMobile, hasDetails, type StudentDetails } from "@/lib/student-details";

export const metadata: Metadata = { title: "Waiting for approval" };

export default async function PendingPage({ searchParams }: PageProps<"/pending">) {
  const profile = await requireProfile((p) => p.role === "student" && p.status !== "approved");
  const { edit } = await searchParams;
  const supabase = await createClient();
  const [{ data }, consents, grades, access] = await Promise.all([
    supabase
      .from("profiles")
      .select(`${DETAIL_COLUMNS}, consent_email_sent_at`)
      .eq("id", profile.id)
      .single<StudentDetails & { consent_email_sent_at: string | null }>(),
    latestConsents([profile.id]),
    allGrades(),
    gradeAccess(profile.id),
  ]);
  const details: Partial<StudentDetails> = data ?? {};
  const rejected = profile.status === "rejected";
  const filled = hasDetails(details);

  // First visit after confirming the email, or the student chose to edit.
  if (!filled || edit !== undefined) {
    return (
      <SplitScreen>
        <h2 className="text-2xl font-bold">{filled ? "Edit your details" : "Tell us about you"}</h2>
        <p className="mt-2 text-slate-600">
          {filled
            ? rejected
              ? "Fix anything that's wrong and save. Your sign-up goes back to the admin to check again."
              : "Fix anything that's wrong and save. The admin sees your latest details."
            : "An admin checks these details before approving your account. Please fill in everything."}
        </p>
        <p className="mt-1 break-all text-sm text-slate-500">{profile.email}</p>
        <StudentDetailsForm
          signUpEmail={profile.email}
          grades={grades}
          gradeId={access.currentId}
          editing={filled}
          idName={details.school_id_name ?? (details.school_id_path ? "ID card" : null)}
          initial={{
            student_name: details.student_name ?? "",
            // First time: the sign-up email is taken to be the student's own. They can move it to the parent's email instead.
            student_email: filled ? (details.student_email ?? "") : (details.student_email ?? (details.parent_email ? "" : profile.email)),
            parent_name: details.parent_name ?? "",
            parent_mobile: details.parent_mobile ?? "",
            parent_email: details.parent_email ?? "",
            school_name: details.school_name ?? "",
          }}
        />
        <LogoutButton className="mt-6" />
      </SplitScreen>
    );
  }

  const consent = consents.get(profile.id);
  const consented = hasConsent(consent);

  const rows = [
    ["Student name", details.student_name],
    ["Student email", details.student_email || "None"],
    ["Parent name", details.parent_name],
    ["Parent mobile", formatMobile(details.parent_mobile)],
    ["Parent email", details.parent_email],
    ["Current school", details.school_name],
    ["Current grade", grades.find((g) => g.id === access.currentId)?.name ?? "Not chosen yet"],
  ];

  return (
    <SplitScreen>
      <div aria-hidden className="text-5xl">{rejected ? "🚫" : "⏳"}</div>
      <p className="mt-4 text-lg font-semibold text-brand-dark">{greeting(details.student_name ?? profile.name)}</p>
      <h2 className="mt-1 text-2xl font-bold">{rejected ? "Sign-up not approved" : "Waiting for approval"}</h2>
      <p className="mt-2 text-slate-600">
        {rejected
          ? "Your sign-up wasn't approved. If a detail was wrong, edit it below to send it for approval again, or contact the school."
          : "Thanks for signing up. An admin will check your details soon. Log in again later to see if it's approved."}
      </p>
      <section
        className={`mt-6 rounded-2xl border p-4 ${consented ? "border-green-200 bg-green-50" : "border-orange-200 bg-orange-50"}`}
      >
        {consented && consent ? (
          <p className="font-semibold text-green-900">
            ✅ Parent consent given by {consent.parent_name} ({relationLabel(consent.relation).toLowerCase()})
          </p>
        ) : (
          <>
            <p className="font-semibold text-accent-dark">Next: ask your parent to give consent</p>
            <p className="mt-1 text-sm text-slate-700">
              {consent?.withdrawn_at
                ? "Your parent withdrew their consent. Ask them to open the link in the email again if they want you to use the site."
                : "Because you are under 18, a parent or guardian must agree before you can use the site. We email them a link to read and agree."}
            </p>
            <p lang="te" className="mt-1 text-sm text-slate-600">
              మీ తల్లిదండ్రుల ఈమెయిల్‌కు అనుమతి లింక్ పంపాము. దయచేసి ఈమెయిల్ చూసి అనుమతి ఇవ్వమని అడగండి.
            </p>
            <ConsentEmailForm email={details.parent_email ?? null} sentAt={data?.consent_email_sent_at ?? null} />
          </>
        )}
      </section>
      <dl className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 px-4 py-2.5">
            <dt className="shrink-0 text-slate-500">{k}</dt>
            <dd className="break-words text-right font-medium">{v}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 px-4 py-2.5">
          <dt className="shrink-0 text-slate-500">School ID card</dt>
          <dd className="text-right">
            <a href={`/school-id/${profile.id}`} target="_blank" rel="noopener" className="font-medium text-brand hover:underline">
              View
            </a>
          </dd>
        </div>
      </dl>
      <Link
        href="/pending?edit"
        className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-orange-50 font-semibold text-accent-dark ring-1 ring-orange-200 hover:bg-orange-100"
      >
        Edit my details
      </Link>
      <p className="mt-4 break-all text-sm text-slate-500">{profile.email}</p>
      <LogoutButton className="mt-4" />
    </SplitScreen>
  );
}
