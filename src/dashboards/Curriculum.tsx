import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import { deleteGrade, deleteSubject, saveGrade, saveSubject } from "@/app/actions/curriculum";
import { dangerBtn, Field, ghostBtn, input, Notice, primaryBtn } from "@/components/admin-ui";
import { UploadMaterialForm } from "@/components/UploadMaterialForm";
import { LinkPending } from "@/components/LinkPending";
import { getCurriculum, gradeLabel, type Grade, type GradeWithSubjects, type Subject } from "@/lib/curriculum";
import { createClient } from "@/lib/supabase/server";
import { requireDashboard, type DashMode, type SearchParams } from "@/lib/dashboard";
import { uploadOptions } from "@/lib/upload-options";

function GradeFields({ g, nextPosition }: { g?: Grade; nextPosition: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      {g && <input type="hidden" name="id" value={g.id} />}
      <Field label="Grade name" className="sm:col-span-2">
        <input name="name" required maxLength={50} defaultValue={g?.name} placeholder="Grade 9" className={input} />
      </Field>
      <Field label="Board / syllabus" className="sm:col-span-3">
        <input name="board" maxLength={100} defaultValue={g?.board ?? "CBSE · NCERT"} className={input} />
      </Field>
      <Field label="Order">
        <input name="position" type="number" min={0} max={999} defaultValue={g?.position ?? nextPosition} className={input} />
      </Field>
    </div>
  );
}

function SubjectFields({ s, gradeId, grades, nextPosition }: { s?: Subject; gradeId: string; grades: Grade[]; nextPosition: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      {s && <input type="hidden" name="id" value={s.id} />}
      {s ? (
        <Field label="Grade" className="sm:col-span-6">
          <select name="grade_id" defaultValue={s.grade_id} className={input}>
            {grades.map((g) => (
              <option key={g.id} value={g.id}>{gradeLabel(g)}</option>
            ))}
          </select>
        </Field>
      ) : (
        <input type="hidden" name="grade_id" value={gradeId} />
      )}
      <Field label="Name (English)" className="sm:col-span-3">
        <input name="name_en" required maxLength={100} defaultValue={s?.name_en} className={input} />
      </Field>
      <Field label="Name (Telugu)" className="sm:col-span-3">
        <input name="name_te" lang="te" maxLength={100} defaultValue={s?.name_te} className={input} />
      </Field>
      <Field label="Textbook" className="sm:col-span-4">
        <input name="book" maxLength={200} defaultValue={s?.book} className={input} />
      </Field>
      <Field label="Icon (emoji)">
        <input name="icon" maxLength={8} defaultValue={s?.icon ?? "📘"} className={input} />
      </Field>
      <Field label="Order">
        <input name="position" type="number" min={0} max={999} defaultValue={s?.position ?? nextPosition} className={input} />
      </Field>
    </div>
  );
}

/** How many files each subject has, counting every uploaded file once. */
function fileCounts(grade: GradeWithSubjects, chapterIds: { chapter_id: string }[]) {
  const chapterToSubject = new Map(grade.subjects.flatMap((s) => s.chapters.map((c) => [c.id, s.id] as const)));
  const counts = new Map<string, number>();
  for (const row of chapterIds) {
    const s = chapterToSubject.get(row.chapter_id);
    if (s) counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  return counts;
}

export async function Curriculum({ mode, searchParams }: { mode: DashMode; searchParams: SearchParams }) {
  const { base, readOnly } = await requireDashboard(mode);
  const { msg, grade: gradeParam } = await searchParams;
  const supabase = await createClient();
  const [curriculum, { data: files }] = await Promise.all([
    getCurriculum(),
    supabase.from("materials").select("chapter_id").returns<{ chapter_id: string }[]>(),
  ]);
  const grade = curriculum.find((g) => g.id === gradeParam) ?? curriculum[0];
  const subjects = grade?.subjects ?? [];
  const counts = grade ? fileCounts(grade, files ?? []) : new Map<string, number>();
  const nextSubject = Math.max(0, ...subjects.map((s) => s.position)) + 1;
  const nextGrade = Math.max(0, ...curriculum.map((g) => g.position)) + 1;

  return (
    <>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-2xl font-bold sm:text-3xl">Subjects & Chapters</h1>
        <p className="mt-1 text-slate-600">
          Everything is filed by grade: pick a grade, then its subjects, chapters and files.
          {readOnly ? " Only admins add or change them." : " Changes show to students straight away."}
        </p>
        <Notice msg={msg} />

        <nav className="mt-6 flex flex-wrap gap-2" aria-label="Choose grade">
          {curriculum.map((g) => (
            <Link
              key={g.id}
              href={`${base}/curriculum?grade=${g.id}`}
              aria-current={g.id === grade?.id ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                g.id === grade?.id ? "bg-brand text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-brand"
              }`}
            >
              🎓 {gradeLabel(g)}
              <LinkPending />
            </Link>
          ))}
        </nav>
        {!readOnly && (
        <details className="mt-3">
          <summary className={`inline-block ${ghostBtn}`}>Add or edit grades</summary>
          <div className="mt-3 space-y-3">
            {grade && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <h3 className="mb-3 font-semibold">Edit {grade.name}</h3>
                <form action={saveGrade}>
                  <GradeFields g={grade} nextPosition={nextGrade} />
                  <SubmitButton className={`mt-3 ${primaryBtn}`} pendingText="Saving…">Save</SubmitButton>
                </form>
                <form action={deleteGrade} className="mt-3">
                  <input type="hidden" name="id" value={grade.id} />
                  <SubmitButton className={dangerBtn} pendingText="Deleting…" confirm="Press again to delete grade">Delete grade</SubmitButton>
                </form>
              </div>
            )}
            <form action={saveGrade} className="rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="mb-3 font-semibold">Add a grade</h3>
              <GradeFields nextPosition={nextGrade} />
              <SubmitButton className={`mt-3 ${primaryBtn}`} pendingText="Adding…">Add grade</SubmitButton>
            </form>
          </div>
        </details>
        )}

        {!grade ? (
          <p className="mt-6 text-slate-600">{readOnly ? "No grades yet." : "Add a grade first."}</p>
        ) : (
          <>
            {!readOnly && (
              <>
                <h2 className="mt-10 text-lg font-semibold">Upload a chapter</h2>
                <p className="mb-3 text-sm text-slate-600">Pick the subject, name the chapter (or pick one already added), and attach the file.</p>
                <UploadMaterialForm key={grade.id} grades={uploadOptions(curriculum)} defaultGrade={grade.id} />
              </>
            )}

            <h2 className="mt-10 mb-3 text-lg font-semibold">{grade.name} subjects</h2>
            <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
              {subjects.map((s) => {
                const n = counts.get(s.id) ?? 0;
                const withFile = new Set((files ?? []).map((f) => f.chapter_id));
                const noFile = s.chapters.filter((c) => !withFile.has(c.id)).length;
                return (
                  <li key={s.id} className="p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <span aria-hidden className="text-3xl">{s.icon}</span>
                      <span className="mr-auto min-w-0">
                        <span className="block font-semibold">{s.name_en}</span>
                        <span lang="te" className="block text-sm text-slate-600">{s.name_te}</span>
                        <span className="block text-sm text-slate-500">
                          {s.book && `${s.book} · `}
                          {s.chapters.length} chapters · {n} file{n === 1 ? "" : "s"} · order {s.position}
                        </span>
                        {!readOnly && noFile > 0 && (
                          <span className="mt-1 block text-sm font-medium text-amber-800">
                            {noFile} chapter{noFile === 1 ? " has" : "s have"} no file yet. Open Chapters &amp; files to add {noFile === 1 ? "it" : "them"}.
                          </span>
                        )}
                      </span>
                      <Link href={`${base}/curriculum/${s.id}`} className={primaryBtn}>Chapters & files</Link>
                    </div>
                    {!readOnly && (
                    <details className="mt-3">
                      <summary className={`inline-block ${ghostBtn}`}>Edit subject</summary>
                      <form action={saveSubject} className="mt-3 rounded-xl bg-slate-50 p-4">
                        <SubjectFields s={s} gradeId={grade.id} grades={curriculum} nextPosition={nextSubject} />
                        <SubmitButton className={`mt-3 ${primaryBtn}`} pendingText="Saving…">Save</SubmitButton>
                      </form>
                      <form action={deleteSubject} className="mt-3">
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="grade_id" value={grade.id} />
                        <SubmitButton className={dangerBtn} pendingText="Deleting…" confirm="Press again to delete subject and its chapters">Delete subject and its chapters</SubmitButton>
                      </form>
                    </details>
                    )}
                  </li>
                );
              })}
              {!subjects.length && <li className="p-4 text-slate-600">No subjects in {grade.name} yet.{readOnly ? "" : " Add one below."}</li>}
            </ul>

            {!readOnly && (
              <>
                <h2 className="mt-10 mb-3 text-lg font-semibold">Add a subject to {grade.name}</h2>
                <form action={saveSubject} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
                  <SubjectFields gradeId={grade.id} grades={curriculum} nextPosition={nextSubject} />
                  <SubmitButton className={`mt-4 ${primaryBtn}`} pendingText="Adding…">Add subject</SubmitButton>
                </form>
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}
