import type { Metadata } from "next";
import Link from "next/link";
import { deleteMaterial } from "@/app/actions/staff";
import { ConfirmButton } from "@/components/ConfirmButton";
import { MaterialForm } from "@/components/MaterialForm";
import { getChapter, grade8 } from "@/data/curriculum";
import { getDictionary } from "@/lib/i18n/server";
import { requireStaff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Study materials" };

// Reading a long PDF can take a minute.
export const maxDuration = 300;

export default async function MaterialsPage() {
  const { lang, t } = await getDictionary();
  if (!(await requireStaff("/staff/materials"))) {
    return <p className="rounded-2xl bg-amber-50 p-6 text-amber-900">{t.staffOnly}</p>;
  }
  const supabase = await createClient();
  const { data: materials } = await supabase
    .from("study_materials")
    .select("id, subject, chapter, title, file_name, show_to_students, created_at")
    .order("subject")
    .order("chapter")
    .order("created_at", { ascending: false });

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/staff" className="text-sm text-brand hover:underline">← {t.dashboard}</Link>
      <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{t.materials}</h1>
      <p className="mt-2 text-slate-600">{t.materialsHelp}</p>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="mb-4 font-semibold">{t.addMaterial}</h2>
        <MaterialForm
          subjects={grade8.subjects.map((s) => ({
            slug: s.slug,
            name: s.name[lang],
            chapters: s.chapters.map((c) => ({
              slug: c.slug,
              label: `${c.part ? `${t.part} ${c.part} · ` : ""}${c.number}. ${c.title[lang]}`,
            })),
          }))}
          t={{
            subject: t.subject,
            chapter: t.chapter,
            materialTitle: t.materialTitle,
            uploadFile: t.uploadFile,
            orPaste: t.orPaste,
            showToStudents: t.showToStudents,
            addMaterial: t.addMaterial,
            saving: t.saving,
            saved: t.saved,
            errTitle: t.errTitle,
            errEmpty: t.errEmpty,
            errFile: t.errFile,
            errFailed: t.errFailed,
          }}
        />
      </section>

      <section className="mt-8">
        {!materials?.length ? (
          <p className="text-slate-600">{t.noMaterials}</p>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {materials.map((m) => {
              const found = getChapter(m.subject, m.chapter);
              return (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <span className="min-w-0">
                    <span className="font-medium">{m.title}</span>
                    <span className="block text-sm text-slate-500">
                      {found ? `${found.subject.name[lang]} · ${found.chapter.number}. ${found.chapter.title[lang]}` : m.chapter}
                      {m.file_name && ` · 📄 ${m.file_name}`}
                      {!m.show_to_students && " · 🔒"}
                    </span>
                  </span>
                  <form action={deleteMaterial}>
                    <input type="hidden" name="id" value={m.id} />
                    <ConfirmButton label={t.deleteLabel} confirmLabel={`${t.deleteLabel}?`} />
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
