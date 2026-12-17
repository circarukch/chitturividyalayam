import type { Metadata } from "next";
import Link from "next/link";
import { ConsentEmailForm } from "@/components/ConsentEmailForm";
import { AddStudentEmail } from "@/components/AddStudentEmail";
import { hasConsent, latestConsents, relationLabel } from "@/lib/consent";
import { findLoginTarget } from "@/lib/login-email";
import { redirect } from "next/navigation";
import { PreviewOff } from "@/components/PreviewBanner";
import { createClient, requireProfile } from "@/lib/supabase/server";
import { viewedFor } from "@/lib/view-as";
import { allGrades, gradeAccess } from "@/lib/grade-access";
import { AskForAnotherGrade, PickCurrentGrade } from "@/components/GradeForms";
import { Notice } from "@/components/admin-ui";
import { DETAIL_COLUMNS, formatMobile, type StudentDetails } from "@/lib/student-details";

export const metadata: Metadata = { title: "My profile" };

const dateFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });

/** Whether an email logs into this account, and if not, why not (in plain words). */
async function loginNote(email: string, accountEmail: string, myId: string): Promise<string | null> {
  if (email === accountEmail.toLowerCase()) return null;
  const target = await findLoginTarget(email);
  if (target.kind === "linked" && target.id === myId) return null;
  if (target.kind === "shared") return "Can't be used to log in, because more than one student uses it as their parent email.";
  if (target.kind === "own") return "Can't be used to log in here, because another account was created with it.";
  return "Can't be used to log in right now.";
}

/** A student sees everything the school has about them. Changes go through the school. */
export default async function ProfilePage({ searchParams }: PageProps<"/profile">) {
  const { msg } = await searchParams;
  const viewer = await requireProfile((p) => (p.role === "student" && p.status === "approved") || p.role === "admin");
  // An admin sees the profile of the student they picked on View as.
  const { preview, person } = await viewedFor("student", viewer);
  if (preview && !person) redirect(`/admin/view-as?msg=${encodeURIComponent("Choose a particular student to see their profile.")}`);
  const me = preview ? person! : viewer;
  const supabase = await createClient();
  const [{ data }, consents, access, grades] = await Promise.all([
    supabase
      .from("profiles")
      .select(`${DETAIL_COLUMNS}, created_at, decided_at, consent_email_sent_at`)
      .eq("id", me.id)
      .single<StudentDetails & { created_at: string; decided_at: string | null; consent_email_sent_at: string | null }>(),
    latestConsents([me.id]),
    gradeAccess(me.id),
    allGrades(),
  ]);
  const gradeName = (id: string | null) => grades.find((g) => g.id === id)?.name;
  const extraGrades = access.open.filter((id) => id !== access.currentId).map(gradeName).filter(Boolean);
  const d: Partial<NonNullable<typeof data>> = data ?? {};
  const consent = consents.get(me.id);
  const consented = hasConsent(consent);
  const [studentNote, parentNote] = await Promise.all([
    d.student_email ? loginNote(d.student_email, me.email, me.id) : null,
    d.parent_email ? loginNote(d.parent_email, me.email, me.id) : null,
  ]);

  const emailRow = (email: string | null | undefined, note: string | null) =>
    email ? (
      <>
        <span className="break-all">{email}</span>
        <span className={`block text-xs font-normal ${note ? "text-amber-700" : "text-green-700"}`}>
          {note ?? "Can be used to log in"}
        </span>
      </>
    ) : (
      "None"
    );

  const sections: { title: string; rows: [string, React.ReactNode][] }[] = [
    {
      title: "Student",
      rows: [
        ["Name", d.student_name ?? "Not given"],
        ["Email", d.student_email ? emailRow(d.student_email, studentNote) : preview ? "None yet (the student can add one here)" : <AddStudentEmail key="add" />],
        ["Current school", d.school_name ?? "Not given"],
        ["Current grade", gradeName(access.currentId) ?? "Not chosen yet"],
        ...(extraGrades.length ? ([["Extra grades from the school", extraGrades.join(", ")]] as [string, React.ReactNode][]) : []),
        [
          "School ID card",
          d.school_id_path ? (
            <a href={`/school-id/${me.id}`} target="_blank" rel="noopener" className="text-brand hover:underline">
              View
            </a>
          ) : (
            "Not uploaded"
          ),
        ],
      ],
    },
    {
      title: "Parent or guardian",
      rows: [
        ["Name", d.parent_name ?? "Not given"],
        ["Mobile", formatMobile(d.parent_mobile) || "Not given"],
        ["Email", emailRow(d.parent_email, parentNote)],
      ],
    },
    {
      title: "Account",
      rows: [
        ["Account created with", <span key="e" className="break-all">{me.email}</span>],
        ["Signed up", d.created_at ? dateFmt.format(new Date(d.created_at)) : ""],
        ["Status", <span key="s" className="font-semibold text-green-700">Approved{d.decided_at ? ` on ${dateFmt.format(new Date(d.decided_at))}` : ""}</span>],
        [
          "Parent consent",
          consented && consent ? (
            <span key="c" className="text-green-700">
              Given by {consent.parent_name} ({relationLabel(consent.relation).toLowerCase()}) on {dateFmt.format(new Date(consent.agreed_at))}
              {consent.method === "admin" ? ", recorded by the school" : ""}
            </span>
          ) : (
            <span key="c" className="text-accent-dark">{consent?.withdrawn_at ? "Withdrawn by your parent" : "Not given yet"}</span>
          ),
        ],
      ],
    },
  ];

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/home" className="text-sm text-brand hover:underline">
        ← Back to learning
      </Link>
      <h1 className="mt-3 text-2xl font-bold sm:text-3xl">My profile</h1>
      <p lang="te" className="mt-1 text-slate-600">నా వివరాలు</p>
      <Notice msg={msg} />
      {!access.currentId && <PickCurrentGrade grades={grades} back="/profile" preview={preview} />}

      {sections.map((s) => (
        <section key={s.title} className="mt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{s.title}</h2>
          <dl className="mt-2 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white text-sm">
            {s.rows.map(([k, v]) => (
              <div key={k} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:justify-between sm:gap-6">
                <dt className="shrink-0 text-slate-500">{k}</dt>
                <dd className="break-words font-medium sm:text-right">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}

      {access.currentId && <AskForAnotherGrade grades={grades} access={access} back="/profile" preview={preview} />}

      {!consented && (
        <section className="mt-6 rounded-2xl border border-orange-200 bg-orange-50 p-4">
          <p className="font-semibold text-accent-dark">Please ask your parent to give consent</p>
          {preview ? (
            <PreviewOff />
          ) : (
            <ConsentEmailForm email={d.parent_email ?? null} sentAt={d.consent_email_sent_at ?? null} />
          )}
        </section>
      )}

      <p className="mt-6 rounded-2xl bg-slate-100 p-4 text-sm text-slate-700">
        Is something else wrong? Please ask your school to correct it. The login code always goes only to the email you type on the
        login page.
      </p>
    </main>
  );
}
