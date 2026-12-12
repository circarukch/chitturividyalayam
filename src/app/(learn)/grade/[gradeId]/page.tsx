import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getGrade } from "@/lib/curriculum";
import { canLearn } from "@/lib/access";
import { requireProfile } from "@/lib/supabase/server";

export async function generateMetadata({ params }: PageProps<"/grade/[gradeId]">): Promise<Metadata> {
  return { title: (await getGrade((await params).gradeId))?.name ?? "Grade" };
}

/** Step 2 after logging in: the chosen grade's subjects, each opening to show its chapters. */
export default async function GradePage({ params }: PageProps<"/grade/[gradeId]">) {
  const me = await requireProfile(canLearn);
  const grade = await getGrade((await params).gradeId);
  if (!grade) notFound();
  const subjects = grade.subjects.filter((s) => s.chapters.length);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <Link href={me.role === "admin" ? "/admin/curriculum" : "/home"} className="text-sm text-brand hover:underline">
        ← {me.role === "admin" ? "Back to admin" : "Choose another grade"}
      </Link>
      <p className="mt-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
        {grade.name}
        {grade.board && ` · ${grade.board}`}
      </p>
      <h1 className="text-2xl font-bold sm:text-3xl">Choose a subject and chapter</h1>
      <p lang="te" className="mt-1 text-slate-600">సబ్జెక్టు మరియు అధ్యాయాన్ని ఎంచుకోండి</p>

      {!subjects.length && <p className="mt-6 text-slate-600">Subjects for this grade will appear here soon.</p>}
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
                <li key={c.id}>
                  <Link href={`/learn/${s.id}/${c.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-slate-50">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-light text-sm font-bold text-brand-dark">
                      {c.number}
                    </span>
                    <span className="mr-auto min-w-0">
                      {c.part != null && <span className="block text-xs font-semibold uppercase text-slate-500">Part {c.part}</span>}
                      <span className="block font-medium">{c.title_en}</span>
                      <span lang="te" className="block text-sm text-slate-600">{c.title_te}</span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-brand">Open</span>
                  </Link>
                </li>
              ))}
            </ol>
          </details>
        ))}
      </div>
    </main>
  );
}
