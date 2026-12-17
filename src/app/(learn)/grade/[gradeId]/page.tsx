import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getGrade } from "@/lib/curriculum";
import { canLearn } from "@/lib/access";
import { showAdminTools, viewedFor } from "@/lib/view-as";
import { allGrades, gradeAccess } from "@/lib/grade-access";
import { AskForAnotherGrade } from "@/components/GradeForms";
import { Notice } from "@/components/admin-ui";
import { requireProfile } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { startLesson } from "@/app/actions/tutors";
import { SubmitButton } from "@/components/SubmitButton";
import { myTutor } from "@/lib/tutor-server";
import { isLang, LANG_COOKIE, LANG_LABEL, LANG_NAME_EN, LANGS } from "@/lib/tutors";

export async function generateMetadata({ params }: PageProps<"/grade/[gradeId]">): Promise<Metadata> {
  return { title: (await getGrade((await params).gradeId))?.name ?? "Grade" };
}

/** Step 2 after logging in: the chosen grade's subjects, each opening to show its chapters. */
export default async function GradePage({ params, searchParams }: PageProps<"/grade/[gradeId]">) {
  const me = await requireProfile(canLearn);
  const admin = await showAdminTools(me);
  const [grade, { tutor: current, tutors }, jar] = await Promise.all([getGrade((await params).gradeId), myTutor(me), cookies()]);
  if (!grade) notFound();
  // Students (and an admin previewing one student) only open their own grade and the extra grades the school agreed to.
  // The database hides the rest anyway; this explains it instead of showing an empty page.
  const viewed = me.role === "admin" ? (await viewedFor("student", me)).person : me;
  const access = viewed?.role === "student" ? await gradeAccess(viewed.id) : null;
  if (access && !access.currentId) redirect("/home");
  if (access && !access.open.includes(grade.id)) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <Link href="/home" className="text-sm text-brand hover:underline">← Back to your grade</Link>
        <h1 className="mt-3 text-2xl font-bold sm:text-3xl">{grade.name} isn&rsquo;t open for you yet</h1>
        <p className="mt-2 text-slate-600">You can ask the school for it below. Once they agree, it appears with your grade.</p>
        <Notice msg={(await searchParams).msg} />
        <AskForAnotherGrade grades={await allGrades()} access={access} back={`/grade/${grade.id}`} preview={me.role === "admin"} heading="Ask for this grade" preselect={grade.id} />
      </main>
    );
  }
  const lastLang = jar.get(LANG_COOKIE)?.value;
  const lang = isLang(lastLang) ? lastLang : "en";
  const select = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base focus:border-brand focus:outline-none";
  const subjects = grade.subjects.filter((s) => s.chapters.length);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <Link href={admin ? "/admin/curriculum" : "/home"} className="text-sm text-brand hover:underline">
        ← {admin ? "Back to admin" : "Choose another grade"}
      </Link>
      <p className="mt-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
        {grade.name}
        {grade.board && ` · ${grade.board}`}
      </p>
      <h1 className="text-2xl font-bold sm:text-3xl">Choose a chapter</h1>
      <p lang="te" className="mt-1 text-slate-600">అధ్యాయాన్ని ఎంచుకోండి</p>

      {!subjects.length && <p className="mt-6 text-slate-600">Subjects for this grade will appear here soon.</p>}
      {/* One form: the tutor and language chosen here go with whichever chapter's "Get explanation" is pressed. */}
      <form action={startLesson}>
      {subjects.length > 0 && (
        <section className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Choose your tutor</span>
            {tutors.length ? (
              <select name="tutor_id" defaultValue={current?.id ?? tutors[0].id} className={select}>
                {tutors.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.name_te}{t.name_hi ? ` · ${t.name_hi}` : ""})
                  </option>
                ))}
              </select>
            ) : (
              <span className="block rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                No tutor is switched on yet. The school can switch one on in Admin, Tutors.
              </span>
            )}
            <Link href={`/tutors?back=${encodeURIComponent(`/grade/${grade.id}`)}`} className="mt-1 inline-block text-sm text-brand underline">
              Hear the tutors&apos; voices
            </Link>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Choose the language</span>
            <select name="lang" defaultValue={lang} className={select}>
              {LANGS.map((l) => (
                <option key={l} value={l}>
                  {LANG_LABEL[l]}{l !== "en" ? ` (${LANG_NAME_EN[l]})` : ""}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-sm text-slate-500">Our tutors are AI (computer programs), not real people.</span>
          </label>
        </section>
      )}
      <div className="mt-6 space-y-4">
        {subjects.map((s) => (
          <details
            key={s.id}
            open={subjects.length === 1}
            className="group rounded-2xl border border-slate-200 bg-white open:shadow-sm"
          >
            <summary className="flex cursor-pointer list-none items-center gap-4 p-5 [&::-webkit-details-marker]:hidden">
              <span className="mr-auto min-w-0">
                <span className="block text-lg font-semibold">{s.name_en}</span>
                <span lang="te" className="block text-slate-600">{s.name_te}</span>
                {s.book && <span className="block text-sm text-slate-500">{s.book}</span>}
              </span>
              <span className="shrink-0 text-sm text-brand">
                {s.chapters.length} chapter{s.chapters.length === 1 ? "" : "s"}
              </span>
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-full border border-slate-300 text-slate-500 transition group-open:rotate-180"
              >
                <svg viewBox="0 0 20 20" fill="currentColor" className="size-4">
                  <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4Z" />
                </svg>
              </span>
            </summary>
            <ol className="divide-y divide-slate-200 border-t border-slate-200">
              {s.chapters.map((c) => (
                <li key={c.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:gap-4">
                  <span className="flex min-w-0 items-center gap-4 sm:mr-auto">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-light text-sm font-bold text-brand-dark">
                      {c.number}
                    </span>
                    <span className="min-w-0">
                      {c.part != null && <span className="block text-xs font-semibold uppercase text-slate-500">Part {c.part}</span>}
                      <span className="block font-medium">{c.title_en}</span>
                      <span lang="te" className="block text-sm text-slate-600">{c.title_te}</span>
                    </span>
                  </span>
                  <span className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:items-center">
                    <SubmitButton
                        name="chapter_path"
                        value={`/learn/${s.id}/${c.id}`}
                        pendingText="Opening…"
                        className="whitespace-nowrap rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark"
                      >
                        Get explanation
                      </SubmitButton>
                    <Link
                      href={`/learn/${s.id}/${c.id}`}
                      className="whitespace-nowrap rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
                    >
                      Study materials
                    </Link>
                  </span>
                </li>
              ))}
            </ol>
          </details>
        ))}
      </div>
      </form>
    </main>
  );
}
