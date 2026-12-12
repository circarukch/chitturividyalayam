import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSubject, gradeLabel } from "@/lib/curriculum";
import { canLearn } from "@/lib/access";
import { showAdminTools } from "@/lib/view-as";
import { createClient, requireProfile } from "@/lib/supabase/server";

export async function generateMetadata({ params }: PageProps<"/learn/[subjectId]">): Promise<Metadata> {
  return { title: (await getSubject((await params).subjectId))?.name_en ?? "Subject" };
}

export default async function SubjectPage({ params }: PageProps<"/learn/[subjectId]">) {
  const me = await requireProfile(canLearn);
  const admin = await showAdminTools(me);
  const { subjectId } = await params;
  const supabase = await createClient();
  // The subject and its file counts at the same time (files are matched to chapters through the join).
  const [subject, { data }] = await Promise.all([
    getSubject(subjectId),
    supabase.from("materials").select("chapter_id, chapters!inner(subject_id)").eq("chapters.subject_id", subjectId),
  ]);
  if (!subject) notFound();
  const counts = new Map<string, number>();
  for (const row of data ?? []) counts.set(row.chapter_id, (counts.get(row.chapter_id) ?? 0) + 1);

  return (
    <>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Link href={admin ? `/admin/curriculum/${subject.id}` : `/grade/${subject.grade.id}`} className="text-sm text-brand hover:underline">
          ← {admin ? "Back to admin" : `${subject.grade.name} subjects`}
        </Link>
        <h1 className="mt-3 text-2xl font-bold sm:text-3xl">
          {subject.name_en}
        </h1>
        <p className="mt-1 text-sm font-semibold uppercase text-slate-500">{gradeLabel(subject.grade)}</p>
        <p lang="te" className="mt-1 text-slate-600">{subject.name_te} · {subject.book}</p>

        <ol className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {subject.chapters.map((c) => {
            const n = counts.get(c.id) ?? 0;
            return (
              <li key={c.id}>
                <Link href={`/learn/${subject.id}/${c.id}`} className="flex items-center gap-4 p-4 hover:bg-slate-50">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-light font-bold text-brand-dark">
                    {c.number}
                  </span>
                  <span className="mr-auto min-w-0">
                    {c.part != null && <span className="block text-xs font-semibold uppercase text-slate-500">Part {c.part}</span>}
                    <span className="block font-medium">{c.title_en}</span>
                    <span lang="te" className="block text-sm text-slate-600">{c.title_te}</span>
                  </span>
                  <span className={`shrink-0 text-sm ${n ? "text-brand" : "text-slate-400"}`}>
                    {n ? `${n} file${n > 1 ? "s" : ""}` : "No files yet"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </main>
    </>
  );
}
