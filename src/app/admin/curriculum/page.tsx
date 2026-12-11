import type { Metadata } from "next";
import Link from "next/link";
import { deleteGrade, deleteSubject, saveGrade, saveSubject } from "@/app/actions/curriculum";
import { AdminNav } from "@/components/AdminNav";
import { dangerBtn, Field, ghostBtn, input, Notice, primaryBtn } from "@/components/admin-ui";
import { TopBar } from "@/components/TopBar";
import { UploadMaterialForm } from "@/components/UploadMaterialForm";
import { getCurriculum, gradeLabel, type Grade, type GradeWithSubjects, type Subject } from "@/lib/curriculum";
import { createClient, requireProfile } from "@/lib/supabase/server";
import { uploadOptions } from "@/lib/upload-options";

export const metadata: Metadata = { title: "Subjects & study materials" };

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

async function fileCounts(grade: GradeWithSubjects) {
  const chapterToSubject = new Map(grade.subjects.flatMap((s) => s.chapters.map((c) => [c.id, s.id] as const)));
  const counts = new Map<string, number>();
  if (!chapterToSubject.size) return counts;
  const supabase = await createClient();
  const { data } = await supabase.from("materials").select("chapter_id").in("chapter_id", [...chapterToSubject.keys()]);
  for (const row of data ?? []) {
    const s = chapterToSubject.get(row.chapter_id);
    if (s) counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  return counts;
}

export default async function CurriculumPage({ searchParams }: PageProps<"/admin/curriculum">) {
  const me = await requireProfile((p) => p.role === "admin");
  const { msg, grade: gradeParam } = await searchParams;
  const curriculum = await getCurriculum();
  const grade = curriculum.find((g) => g.id === gradeParam) ?? curriculum[0];
  const subjects = grade?.subjects ?? [];
  const counts = grade ? await fileCounts(grade) : new Map<string, number>();
  const nextSubject = Math.max(0, ...subjects.map((s) => s.position)) + 1;
  const nextGrade = Math.max(0, ...curriculum.map((g) => g.position)) + 1;

  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar email={me.email} label="Admin" />
      <AdminNav current="/admin/curriculum" />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-2xl font-bold sm:text-3xl">Subjects & study materials</h1>
        <p className="mt-1 text-slate-600">
          Everything is filed by grade: pick a grade, then its subjects, chapters and files. Changes show to students straight away.
        </p>
        <Notice msg={msg} />

        <nav className="mt-6 flex flex-wrap gap-2" aria-label="Choose grade">
          {curriculum.map((g) => (
            <Link
              key={g.id}
              href={`/admin/curriculum?grade=${g.id}`}
              aria-current={g.id === grade?.id ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                g.id === grade?.id ? "bg-brand text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-brand"
              }`}
            >
              🎓 {gradeLabel(g)}
            </Link>
          ))}
        </nav>
        <details className="mt-3">
          <summary className={`inline-block ${ghostBtn}`}>Add or edit grades</summary>
          <div className="mt-3 space-y-3">
            {grade && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <h3 className="mb-3 font-semibold">Edit {grade.name}</h3>
                <form action={saveGrade}>
                  <GradeFields g={grade} nextPosition={nextGrade} />
                  <button className={`mt-3 ${primaryBtn}`}>Save</button>
                </form>
                <form action={deleteGrade} className="mt-3">
                  <input type="hidden" name="id" value={grade.id} />
                  <button className={dangerBtn}>Delete grade</button>
                </form>
              </div>
            )}
            <form action={saveGrade} className="rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="mb-3 font-semibold">Add a grade</h3>
              <GradeFields nextPosition={nextGrade} />
              <button className={`mt-3 ${primaryBtn}`}>Add grade</button>
            </form>
          </div>
        </details>

        {!grade ? (
          <p className="mt-6 text-slate-600">Add a grade first.</p>
        ) : (
          <>
            <h2 className="mt-10 text-lg font-semibold">Upload a chapter</h2>
            <p className="mb-3 text-sm text-slate-600">Pick the subject, name the chapter (or pick one already added), and attach the file.</p>
            <UploadMaterialForm key={grade.id} grades={uploadOptions(curriculum)} defaultGrade={grade.id} />

            <h2 className="mt-10 mb-3 text-lg font-semibold">{grade.name} subjects</h2>
            <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
              {subjects.map((s) => {
                const n = counts.get(s.id) ?? 0;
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
                      </span>
                      <Link href={`/admin/curriculum/${s.id}`} className={primaryBtn}>Chapters & files</Link>
                    </div>
                    <details className="mt-3">
                      <summary className={`inline-block ${ghostBtn}`}>Edit subject</summary>
                      <form action={saveSubject} className="mt-3 rounded-xl bg-slate-50 p-4">
                        <SubjectFields s={s} gradeId={grade.id} grades={curriculum} nextPosition={nextSubject} />
                        <button className={`mt-3 ${primaryBtn}`}>Save</button>
                      </form>
                      <form action={deleteSubject} className="mt-3">
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="grade_id" value={grade.id} />
                        <button className={dangerBtn}>Delete subject and its chapters</button>
                      </form>
                    </details>
                  </li>
                );
              })}
              {!subjects.length && <li className="p-4 text-slate-600">No subjects in {grade.name} yet. Add one below.</li>}
            </ul>

            <h2 className="mt-10 mb-3 text-lg font-semibold">Add a subject to {grade.name}</h2>
            <form action={saveSubject} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
              <SubjectFields gradeId={grade.id} grades={curriculum} nextPosition={nextSubject} />
              <button className={`mt-4 ${primaryBtn}`}>Add subject</button>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
