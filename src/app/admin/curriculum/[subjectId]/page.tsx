import { SubmitButton } from "@/components/SubmitButton";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteChapter, saveChapter } from "@/app/actions/curriculum";
import { dangerBtn, Field, ghostBtn, input, Notice, primaryBtn } from "@/components/admin-ui";
import { MaterialList } from "@/components/MaterialList";
import { UploadMaterialForm } from "@/components/UploadMaterialForm";
import { chapterNumberLabel } from "@/lib/chapter-label";
import { getCurriculum, gradeLabel, type Chapter } from "@/lib/curriculum";
import { MATERIAL_COLUMNS, type Material } from "@/lib/materials";
import { createClient, requireProfile } from "@/lib/supabase/server";
import { uploadOptions } from "@/lib/upload-options";

export const metadata: Metadata = { title: "Chapters & files" };

function ChapterFields({
  subjectId,
  c,
  plan = "",
  nextNumber,
  nextPart,
}: {
  subjectId: string;
  c?: Chapter;
  plan?: string;
  nextNumber: number;
  nextPart?: number | null;
}) {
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
      <Field label="Teaching plan for the tutors (optional)" className="sm:col-span-6">
        <textarea name="teaching_plan" rows={plan ? 14 : 4} maxLength={20000} defaultValue={plan} className={`${input} font-normal`} />
        <span className="mt-1 block text-xs font-normal text-slate-500">
          What the tutors should teach in this chapter: aims, key ideas, examples and activities. They teach from it together with any
          uploaded files. Useful for subjects without an NCERT book. After changing it, use Rewrite on the chapter page so lessons follow the new plan.
        </span>
      </Field>
    </div>
  );
}

export default async function SubjectChaptersPage({ params, searchParams }: PageProps<"/admin/curriculum/[subjectId]">) {
  await requireProfile((p) => p.role === "admin");
  const [{ subjectId }, { msg }] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  // The whole curriculum (which holds this subject and its chapters) and this subject's files, at the same time.
  const isId = /^[0-9a-f-]{36}$/i.test(subjectId);
  const [curriculum, { data }, { data: planRows }] = await Promise.all([
    getCurriculum(),
    isId
      ? supabase
          .from("materials")
          .select(`${MATERIAL_COLUMNS}, chapters!inner(subject_id)`)
          .eq("chapters.subject_id", subjectId)
          .order("created_at", { ascending: true })
          .returns<Material[]>()
      : { data: [] as Material[] },
    isId
      ? supabase.from("chapters").select("id, teaching_plan").eq("subject_id", subjectId).returns<{ id: string; teaching_plan: string }[]>()
      : { data: [] as { id: string; teaching_plan: string }[] },
  ]);
  const plans = new Map((planRows ?? []).map((r) => [r.id, r.teaching_plan]));
  const grade = curriculum.find((g) => g.subjects.some((s) => s.id === subjectId));
  const found = grade?.subjects.find((s) => s.id === subjectId);
  if (!grade || !found) notFound();
  const subject = { ...found, grade };
  const last = subject.chapters.at(-1);
  const nextNumber = (last?.number ?? 0) + 1;
  const materials = data ?? [];

  return (
    <>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Link href={`/admin/curriculum?grade=${subject.grade_id}`} className="text-sm text-brand hover:underline">
          ← {subject.grade.name} subjects
        </Link>
        <p className="mt-3 text-sm font-semibold uppercase text-slate-500">🎓 {gradeLabel(subject.grade)}</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
          {subject.icon && <span aria-hidden>{subject.icon} </span>}
          {subject.name_en}: chapters & files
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
                  {plans.get(c.id) && <span className="mt-1 block text-xs text-slate-500">Teaching plan written</span>}
                </span>
              </div>
              <div className="mt-3">
                <MaterialList items={materials.filter((m) => m.chapter_id === c.id)} />
              </div>
              <details className="mt-3">
                <summary className={`inline-block ${ghostBtn}`}>Edit chapter</summary>
                <form action={saveChapter} className="mt-3 rounded-xl bg-slate-50 p-4">
                  <ChapterFields subjectId={subject.id} c={c} plan={plans.get(c.id)} nextNumber={nextNumber} />
                  <SubmitButton className={`mt-3 ${primaryBtn}`} pendingText="Saving…">Save</SubmitButton>
                </form>
                <form action={deleteChapter} className="mt-3">
                  <input type="hidden" name="subject_id" value={subject.id} />
                  <input type="hidden" name="id" value={c.id} />
                  <SubmitButton className={dangerBtn} pendingText="Deleting…" confirm="Press again to delete chapter">Delete chapter</SubmitButton>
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
            <SubmitButton className={`mt-4 ${primaryBtn}`} pendingText="Adding…">Add chapter</SubmitButton>
          </form>
        </details>
      </main>
    </>
  );
}
