import type { Metadata } from "next";
import Link from "next/link";
import { deleteSubject, saveSubject } from "@/app/actions/curriculum";
import { AdminNav } from "@/components/AdminNav";
import { dangerBtn, Field, ghostBtn, input, Notice, primaryBtn } from "@/components/admin-ui";
import { TopBar } from "@/components/TopBar";
import { getCurriculum, type Subject } from "@/lib/curriculum";
import { requireProfile } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Subjects & chapters" };

function SubjectFields({ s, nextPosition }: { s?: Subject; nextPosition: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      {s && <input type="hidden" name="id" value={s.id} />}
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

export default async function CurriculumPage({ searchParams }: PageProps<"/admin/curriculum">) {
  const me = await requireProfile((p) => p.role === "admin");
  const { msg } = await searchParams;
  const subjects = await getCurriculum();
  const nextPosition = Math.max(0, ...subjects.map((s) => s.position)) + 1;

  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar email={me.email} label="Admin" />
      <AdminNav current="/admin/curriculum" />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-2xl font-bold sm:text-3xl">Subjects & chapters</h1>
        <p className="mt-1 text-slate-600">Changes show to students straight away.</p>
        <Notice msg={msg} />

        <ul className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {subjects.map((s) => (
            <li key={s.id} className="p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span aria-hidden className="text-3xl">{s.icon}</span>
                <span className="mr-auto min-w-0">
                  <span className="block font-semibold">{s.name_en}</span>
                  <span lang="te" className="block text-sm text-slate-600">{s.name_te}</span>
                  <span className="block text-sm text-slate-500">
                    {s.book && `${s.book} · `}
                    {s.chapters.length} chapters · order {s.position}
                  </span>
                </span>
                <Link href={`/admin/curriculum/${s.id}`} className={primaryBtn}>Chapters</Link>
              </div>
              <details className="mt-3">
                <summary className={`inline-block ${ghostBtn}`}>Edit subject</summary>
                <form action={saveSubject} className="mt-3 rounded-xl bg-slate-50 p-4">
                  <SubjectFields s={s} nextPosition={nextPosition} />
                  <button className={`mt-3 ${primaryBtn}`}>Save</button>
                </form>
                <form action={deleteSubject} className="mt-3">
                  <input type="hidden" name="id" value={s.id} />
                  <button className={dangerBtn}>Delete subject and its chapters</button>
                </form>
              </details>
            </li>
          ))}
          {!subjects.length && <li className="p-4 text-slate-600">No subjects yet. Add one below.</li>}
        </ul>

        <h2 className="mt-10 mb-3 text-lg font-semibold">Add a subject</h2>
        <form action={saveSubject} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
          <SubjectFields nextPosition={nextPosition} />
          <button className={`mt-4 ${primaryBtn}`}>Add subject</button>
        </form>
      </main>
    </div>
  );
}
