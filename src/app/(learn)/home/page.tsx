import type { Metadata } from "next";
import Link from "next/link";
import { getCurriculum } from "@/lib/curriculum";
import { createClient, requireProfile } from "@/lib/supabase/server";
import { ConsentEmailForm } from "@/components/ConsentEmailForm";
import { hasConsent, latestConsents } from "@/lib/consent";
import { PreviewOff } from "@/components/PreviewBanner";
import { viewedFor } from "@/lib/view-as";
import { greeting } from "@/lib/greeting";
import { allGrades, openGradesFor } from "@/lib/grade-access";
import { AskForAnotherGrade, PickCurrentGrade } from "@/components/GradeForms";
import { Notice } from "@/components/admin-ui";

export const metadata: Metadata = { title: "Choose a grade" };

export default async function StudentHome({ searchParams }: PageProps<"/home">) {
  const { msg } = await searchParams;
  const me = await requireProfile((p) => (p.role === "student" && p.status === "approved") || p.role === "admin");
  // An admin previewing sees the student they picked on View as (or no one's details).
  const { preview, person } = await viewedFor("student", me);
  const profile = preview ? person : me;
  const supabase = await createClient();
  // Asked for all at once, so the page doesn't wait on each in turn.
  const [curriculum, consents, { data: extra }, access, everyGrade] = await Promise.all([
    getCurriculum(),
    latestConsents(profile ? [profile.id] : []),
    profile
      ? supabase
          .from("profiles")
          .select("parent_email, consent_email_sent_at")
          .eq("id", profile.id)
          .maybeSingle<{ parent_email: string | null; consent_email_sent_at: string | null }>()
      : { data: null },
    openGradesFor(profile, preview),
    allGrades(),
  ]);
  // A student sees their current grade first, then any other grade the school agreed to (the database hides the rest).
  // Null access means every grade: an admin previewing "any student".
  const rank = (id: string) => (access ? access.open.indexOf(id) : 0);
  const grades = curriculum
    .filter((g) => g.subjects.length && rank(g.id) >= 0)
    .sort((a, b) => rank(a.id) - rank(b.id));
  const mustPick = Boolean(access && !access.currentId);
  // Students approved before parent consent existed are asked to send the link too.
  const consentAsk = !profile || hasConsent(consents.get(profile.id))
    ? null
    : (extra ?? { parent_email: null, consent_email_sent_at: null });
  return (
    <>
      <main className="mx-auto max-w-5xl px-4 py-8">
        {consentAsk && (
          <section className="mb-6 rounded-2xl border border-orange-200 bg-orange-50 p-4">
            <p className="font-semibold text-accent-dark">Please ask your parent to give consent</p>
            <p className="mt-1 text-sm text-slate-700">
              Because you are under 18, a parent or guardian needs to agree that you can use this site. Enter their email and we
              will send them a link to read and agree.
            </p>
            {preview ? (
              <PreviewOff>The student types their parent&rsquo;s email here. Switched off in the admin preview.</PreviewOff>
            ) : (
              <ConsentEmailForm email={consentAsk.parent_email} sentAt={consentAsk.consent_email_sent_at} />
            )}
          </section>
        )}
        <p data-testid="greeting" className="text-xl font-semibold text-brand-dark sm:text-2xl">{greeting(profile?.name)}</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{mustPick ? "Tell us your grade" : access ? (grades.length > 1 ? "Your grades" : "Your grade") : "Which grade do you want to study?"}</h1>
        <p lang="te" className="mt-1 text-slate-600">{mustPick ? "మీ తరగతిని తెలియజేయండి" : access ? "మీ తరగతి" : "మీరు ఏ తరగతి చదవాలనుకుంటున్నారు?"}</p>
        <Notice msg={msg} />
        {mustPick && <PickCurrentGrade grades={everyGrade} back="/home" preview={preview} />}
        {!mustPick && !grades.length && (
          <p className="mt-6 text-slate-600">
            {access?.currentId ? "Lessons for your grade will appear here soon." : "Grades will appear here soon."}
          </p>
        )}
        <ul className="mt-6 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
          {grades.map((g) => {
            const chapters = g.subjects.reduce((n, s) => n + s.chapters.length, 0);
            return (
              <li key={g.id}>
                <Link
                  href={`/grade/${g.id}`}
                  className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-brand hover:shadow-md"
                >
                  {access && (
                    <span className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {g.id === access.currentId ? "Your grade" : "Extra grade from the school"}
                    </span>
                  )}
                  <span className="text-2xl font-bold text-brand-dark">{g.name}</span>
                  {g.board && <span className="mt-1 text-sm font-semibold uppercase tracking-wide text-slate-500">{g.board}</span>}
                  <span className="mt-4 text-sm text-slate-600">
                    {g.subjects.length} subject{g.subjects.length === 1 ? "" : "s"} · {chapters} chapter{chapters === 1 ? "" : "s"}
                  </span>
                  <span className="mt-auto pt-4 text-sm font-semibold text-brand">Open {g.name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        {access && !mustPick && <AskForAnotherGrade grades={everyGrade} access={access} back="/home" preview={preview} />}
      </main>
    </>
  );
}
