import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteChapter, saveChapter } from "@/app/actions/curriculum";
import { AdminNav } from "@/components/AdminNav";
import { dangerBtn, Field, ghostBtn, input, Notice, primaryBtn } from "@/components/admin-ui";
import { MaterialList } from "@/components/MaterialList";
import { TopBar } from "@/components/TopBar";
import { UploadMaterialForm } from "@/components/UploadMaterialForm";
import { chapterNumberLabel } from "@/lib/chapter-label";
import { getCurriculum, getSubject, gradeLabel, type Chapter } from "@/lib/curriculum";
import { MATERIAL_COLUMNS, type Material } from "@/lib/materials";
import { createClient, requireProfile } from "@/lib/supabase/server";
import { uploadOptions } from "@/lib/upload-options";

export const metadata: Metadata = { title: "Chapters & files" };

function ChapterFields({ subjectId, c, nextNumber, nextPart }: { subjectId: string; c?: Chapter; nextNumber: number; nextPart?: number | null }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <input type="hidden" name="subject_id" value={subjectId} />
      {c && <input type="hidden" name="id" value={c.id} />}
      <Field label="Book part (optional)">
        <input name="part" type="number" min={0} max={9} defaultValue={(c ? c.part : nextPart) ?? ""} placeholder="—" className={input} />
      </Field>
      <Field label="Chapter no.">
        <input name="number" type="number" min={0} max={999} required defaultValue={c?.number ?? nextNumber} className={input} />
      </Field>
      <Field label="Chapter name" className="sm:col-span-4">
        <input name="title_en" required maxLength={200} defaultValue={c?.title_en} className={input} />
      </Field>
      <Field label="Chapter name in Telugu (optional)" className="sm:col-span-6">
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

  const supabase = await createClient();
  const [curriculum, { data }] = await Promise.all([
    getCurriculum(),
    subject.chapters.length
      ? supabase
          .from("materials")
          .select(MATERIAL_COLUMNS)
          .in("chapter_id", subject.chapters.map((c) => c.id))
          .order("created_at", { ascending: true })
          .returns<Material[]>()
      : Promise.resolve({ data: [] as Material[] }),
  ]);
  const materials = data ?? [];

  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar email={me.email} label="Admin" />
      <AdminNav current="/admin/curriculum" />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Link href={`/admin/curriculum?grade=${subject.grade_id}`} className="text-sm text-brand hover:underline">
          ← {subject.grade.name} subjects
        </Link>
        <p className="mt-3 text-sm font-semibold uppercase text-slate-500">🎓 {gradeLabel(subject.grade)}</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
          <span aria-hidden>{subject.icon}</span> {subject.name_en}: chapters & files
        </h1>
        <p lang="te" className="mt-1 text-slate-600">{subject.name_te}</p>
        <Notice msg={msg} />

        <h2 className="mt-8 text-lg font-semibold">Upload a chapter</h2>
        <p className="mb-3 text-sm text-slate-600">Name a new chapter, or pick one already added, and attach the file.</p>
        <UploadMaterialForm grades={uploadOptions(curriculum)} defaultGrade={subject.grade_id} defaultSubject={subject.id} />

        <h2 className="mt-10 mb-3 text-lg font-semibold">Chapters and their files</h2>
        <ol className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {subject.chapters.map((c) => (
            <li key={c.id} className="p-4">
              <div className="flex flex-wrap items-start gap-3">
                <span className="mr-auto min-w-0">
                  <span className="block text-xs font-semibold uppercase text-slate-500">{chapterNumberLabel(c)}</span>
                  <span className="block font-medium">{c.title_en}</span>
                  <span lang="te" className="block text-sm text-slate-600">{c.title_te}</span>
                </span>
              </div>
              <div className="mt-3">
                <MaterialList items={materials.filter((m) => m.chapter_id === c.id)} />
              </div>
              <details className="mt-3">
                <summary className={`inline-block ${ghostBtn}`}>Edit chapter</summary>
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
          {!subject.chapters.length && <li className="p-4 text-slate-600">No chapters yet. Use Upload a chapter above to add the first one.</li>}
        </ol>

        <details className="mt-8">
          <summary className={`inline-block ${ghostBtn}`}>Add a chapter without a file</summary>
          <form action={saveChapter} className="mt-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
            <ChapterFields subjectId={subject.id} nextNumber={nextNumber} nextPart={last?.part} />
            <button className={`mt-4 ${primaryBtn}`}>Add chapter</button>
          </form>
        </details>
      </main>
    </div>
  );
}
