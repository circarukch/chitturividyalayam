import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteChapter, saveChapter } from "@/app/actions/curriculum";
import { dangerBtn, Field, ghostBtn, input, Notice, primaryBtn } from "@/components/admin-ui";
import { MaterialList } from "@/components/MaterialList";
import { UploadMaterialForm } from "@/components/UploadMaterialForm";
import { ChapterFileUpload } from "@/components/ChapterFileUpload";
import { chapterNumberLabel } from "@/lib/chapter-label";
import { getCurriculum, gradeLabel, type Chapter } from "@/lib/curriculum";
import { MATERIAL_COLUMNS, type Material } from "@/lib/materials";
import { createClient } from "@/lib/supabase/server";
import { requireDashboard, type DashMode, type SearchParams } from "@/lib/dashboard";
import { uploadOptions } from "@/lib/upload-options";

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

export async function SubjectChapters({
  mode,
  params,
  searchParams,
}: {
  mode: DashMode;
  params: Promise<{ subjectId: string }>;
  searchParams: SearchParams;
}) {
  const { base, readOnly } = await requireDashboard(mode);
  const [{ subjectId }, { msg }] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  // The whole curriculum (which holds this subject and its chapters) and this subject's files, at the same time.
  const [curriculum, { data }] = await Promise.all([
    getCurriculum(),
    /^[0-9a-f-]{36}$/i.test(subjectId)
      ? supabase
          .from("materials")
          .select(`${MATERIAL_COLUMNS}, chapters!inner(subject_id)`)
          .eq("chapters.subject_id", subjectId)
          .order("created_at", { ascending: true })
          .returns<Material[]>()
      : { data: [] as Material[] },
  ]);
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
        <Link href={`${base}/curriculum?grade=${subject.grade_id}`} className="text-sm text-brand hover:underline">
          ← {subject.grade.name} subjects
        </Link>
        <p className="mt-3 text-sm font-semibold uppercase text-slate-500">🎓 {gradeLabel(subject.grade)}</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
          <span aria-hidden>{subject.icon}</span> {subject.name_en}: chapters & files
        </h1>
        <p lang="te" className="mt-1 text-slate-600">{subject.name_te}</p>
        <Notice msg={msg} />

        {!readOnly && (
          <>
            <h2 className="mt-8 text-lg font-semibold">Upload a chapter</h2>
            <p className="mb-3 text-sm text-slate-600">Name a new chapter, or pick one already added, and attach the file.</p>
            <UploadMaterialForm grades={uploadOptions(curriculum)} defaultGrade={subject.grade_id} defaultSubject={subject.id} />
          </>
        )}

        <h2 className="mt-10 mb-3 text-lg font-semibold">Chapters and their files</h2>
        <ol className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {subject.chapters.map((c) => {
            const files = materials.filter((m) => m.chapter_id === c.id);
            return (
            <li key={c.id} className="p-4">
              <div className="flex flex-wrap items-start gap-3">
                <span className="mr-auto min-w-0">
                  <span className="block text-xs font-semibold uppercase text-slate-500">{chapterNumberLabel(c)}</span>
                  <span className="block font-medium">{c.title_en}</span>
                  <span lang="te" className="block text-sm text-slate-600">{c.title_te}</span>
                </span>
              </div>
              <div className="mt-3">
                {!readOnly && !files.length ? (
                  <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                    This chapter has no file yet. Students see the chapter, but there is nothing to open. Add its file below.
                  </p>
                ) : (
                  <MaterialList items={files} readOnly={readOnly} />
                )}
              </div>
              {!readOnly && (
                <ChapterFileUpload gradeId={subject.grade_id} chapterId={c.id} chapterName={c.title_en} open={!files.length} />
              )}
              {!readOnly && (
              <details className="mt-3">
                <summary className={`inline-block ${ghostBtn}`}>Edit chapter</summary>
                <form action={saveChapter} className="mt-3 rounded-xl bg-slate-50 p-4">
                  <ChapterFields subjectId={subject.id} c={c} nextNumber={nextNumber} />
                  <SubmitButton className={`mt-3 ${primaryBtn}`} pendingText="Saving…">Save</SubmitButton>
                </form>
                <form action={deleteChapter} className="mt-3">
                  <input type="hidden" name="subject_id" value={subject.id} />
                  <input type="hidden" name="id" value={c.id} />
                  <SubmitButton className={dangerBtn} pendingText="Deleting…" confirm="Press again to delete chapter">Delete chapter</SubmitButton>
                </form>
              </details>
              )}
            </li>
            );
          })}
          {!subject.chapters.length && (
            <li className="p-4 text-slate-600">No chapters yet.{readOnly ? "" : " Use Upload a chapter above to add the first one."}</li>
          )}
        </ol>

        {!readOnly && (
        <details className="mt-8">
          <summary className={`inline-block ${ghostBtn}`}>Add a chapter without a file</summary>
          <form action={saveChapter} className="mt-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
            <p className="mb-3 text-sm text-slate-600">
              Only the chapter name is saved here. You can add its file later with &quot;Upload a file&quot; under the chapter.
            </p>
            <ChapterFields subjectId={subject.id} nextNumber={nextNumber} nextPart={last?.part} />
            <SubmitButton className={`mt-4 ${primaryBtn}`} pendingText="Adding…">Add chapter</SubmitButton>
          </form>
        </details>
        )}
      </main>
    </>
  );
}
