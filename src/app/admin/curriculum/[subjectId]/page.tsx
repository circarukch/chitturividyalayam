import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteChapter, saveChapter } from "@/app/actions/curriculum";
import { AdminNav } from "@/components/AdminNav";
import { dangerBtn, Field, ghostBtn, input, Notice, primaryBtn } from "@/components/admin-ui";
import { TopBar } from "@/components/TopBar";
import { chapterNumberLabel } from "@/lib/chapter-label";
import { getSubject, type Chapter } from "@/lib/curriculum";
import { requireProfile } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Chapters" };

function ChapterFields({ subjectId, c, nextNumber, nextPart }: { subjectId: string; c?: Chapter; nextNumber: number; nextPart?: number | null }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <input type="hidden" name="subject_id" value={subjectId} />
      {c && <input type="hidden" name="id" value={c.id} />}
      <Field label="Part (optional)">
        <input name="part" type="number" min={0} max={9} defaultValue={(c ? c.part : nextPart) ?? ""} placeholder="—" className={input} />
      </Field>
      <Field label="Chapter no.">
        <input name="number" type="number" min={0} max={999} required defaultValue={c?.number ?? nextNumber} className={input} />
      </Field>
      <Field label="Title (English)" className="sm:col-span-4">
        <input name="title_en" required maxLength={200} defaultValue={c?.title_en} className={input} />
      </Field>
      <Field label="Title (Telugu)" className="sm:col-span-6">
        <input name="title_te" lang="te" maxLength={200} defaultValue={c?.title_te} className={input} />
      </Field>
    </div>
  );
}

export default async function SubjectChaptersPage({ params, searchParams }: PageProps<"/admin/curriculum/[subjectId]">) {
  const me = await requireProfile((p) => p.role === "admin");
  const subject = await getSubject((await params).subjectId);
  if (!subject) notFound();
  const { msg } = await searchParams;
  const last = subject.chapters.at(-1);
  const nextNumber = (last?.number ?? 0) + 1;

  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar email={me.email} label="Admin" />
      <AdminNav current="/admin/curriculum" />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Link href="/admin/curriculum" className="text-sm text-brand hover:underline">← All subjects</Link>
        <h1 className="mt-3 text-2xl font-bold sm:text-3xl">
          <span aria-hidden>{subject.icon}</span> {subject.name_en} chapters
        </h1>
        <p lang="te" className="mt-1 text-slate-600">{subject.name_te}</p>
        <Notice msg={msg} />

        <ol className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {subject.chapters.map((c) => (
            <li key={c.id} className="p-4">
              <div className="flex flex-wrap items-start gap-3">
                <span className="mr-auto min-w-0">
                  <span className="block text-xs font-semibold uppercase text-slate-500">{chapterNumberLabel(c)}</span>
                  <span className="block font-medium">{c.title_en}</span>
                  <span lang="te" className="block text-sm text-slate-600">{c.title_te}</span>
                </span>
              </div>
              <details className="mt-2">
                <summary className={`inline-block ${ghostBtn}`}>Edit</summary>
                <form action={saveChapter} className="mt-3 rounded-xl bg-slate-50 p-4">
                  <ChapterFields subjectId={subject.id} c={c} nextNumber={nextNumber} />
                  <button className={`mt-3 ${primaryBtn}`}>Save</button>
                </form>
                <form action={deleteChapter} className="mt-3">
                  <input type="hidden" name="subject_id" value={subject.id} />
                  <input type="hidden" name="id" value={c.id} />
                  <button className={dangerBtn}>Delete chapter</button>
                </form>
              </details>
            </li>
          ))}
          {!subject.chapters.length && <li className="p-4 text-slate-600">No chapters yet. Add one below.</li>}
        </ol>

        <h2 className="mt-10 mb-3 text-lg font-semibold">Add a chapter</h2>
        <form action={saveChapter} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
          <ChapterFields subjectId={subject.id} nextNumber={nextNumber} nextPart={last?.part} />
          <button className={`mt-4 ${primaryBtn}`}>Add chapter</button>
        </form>
      </main>
    </div>
  );
}
