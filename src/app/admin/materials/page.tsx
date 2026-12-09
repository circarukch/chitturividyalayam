import type { Metadata } from "next";
import Link from "next/link";
import { deleteMaterial, renameMaterial } from "@/app/actions/materials";
import { AdminNav } from "@/components/AdminNav";
import { dangerBtn, ghostBtn, input, primaryBtn } from "@/components/admin-ui";
import { TopBar } from "@/components/TopBar";
import { UploadMaterialForm } from "@/components/UploadMaterialForm";
import { chapterNumberLabel } from "@/lib/chapter-label";
import { getCurriculum } from "@/lib/curriculum";
import { fileIcon, fileSize, MATERIAL_COLUMNS, type Material } from "@/lib/materials";
import { createClient, requireProfile } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Study materials" };

export default async function AdminMaterialsPage({ searchParams }: PageProps<"/admin/materials">) {
  const me = await requireProfile((p) => p.role === "admin");
  const { subject: subjectParam } = await searchParams;
  const curriculum = await getCurriculum();
  const subject = curriculum.find((s) => s.id === subjectParam) ?? curriculum[0];

  const supabase = await createClient();
  const chapterIds = subject?.chapters.map((c) => c.id) ?? [];
  const { data } = chapterIds.length
    ? await supabase
        .from("materials")
        .select(MATERIAL_COLUMNS)
        .in("chapter_id", chapterIds)
        .order("created_at", { ascending: true })
        .returns<Material[]>()
    : { data: [] as Material[] };
  const materials = data ?? [];

  const options = curriculum.map((s) => ({
    id: s.id,
    name: s.name_en,
    chapters: s.chapters.map((c) => ({ id: c.id, label: `${chapterNumberLabel(c)}: ${c.title_en}` })),
  }));

  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar email={me.email} label="Admin" />
      <AdminNav current="/admin/materials" />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-2xl font-bold sm:text-3xl">Study materials</h1>
        <p className="mt-1 text-slate-600">
          Approved students see these under each chapter. To change subjects or chapters, use{" "}
          <Link href="/admin/curriculum" className="text-brand hover:underline">Subjects & chapters</Link>.
        </p>

        {!subject ? (
          <p className="mt-6 text-slate-600">Add a subject first.</p>
        ) : (
          <>
            <h2 className="mt-8 mb-3 text-lg font-semibold">Upload a file</h2>
            <UploadMaterialForm key={subject.id} subjects={options} defaultSubject={subject.id} />

            <h2 className="mt-10 mb-3 text-lg font-semibold">Uploaded</h2>
            <nav className="flex gap-2 overflow-x-auto" aria-label="Choose subject">
              {curriculum.map((s) => (
                <Link
                  key={s.id}
                  href={`/admin/materials?subject=${s.id}`}
                  aria-current={s.id === subject.id ? "page" : undefined}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                    s.id === subject.id ? "bg-brand text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"
                  }`}
                >
                  {s.icon} {s.name_en}
                </Link>
              ))}
            </nav>

            {!materials.length ? (
              <p className="mt-6 text-slate-600">Nothing uploaded for {subject.name_en} yet.</p>
            ) : (
              <div className="mt-6 space-y-6">
                {subject.chapters
                  .map((c) => ({ c, items: materials.filter((m) => m.chapter_id === c.id) }))
                  .filter(({ items }) => items.length)
                  .map(({ c, items }) => (
                    <section key={c.id}>
                      <h3 className="mb-2 font-semibold text-slate-800">
                        {chapterNumberLabel(c)}: {c.title_en}
                      </h3>
                      <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
                        {items.map((m) => (
                          <li key={m.id} className="p-4">
                            <div className="flex flex-wrap items-center gap-3">
                              <span aria-hidden className="text-2xl">{fileIcon(m.file_name)}</span>
                              <a href={`/materials/${m.id}`} target="_blank" rel="noopener" className="mr-auto min-w-0 hover:underline">
                                <span className="block break-words font-medium">{m.title}</span>
                                <span className="block break-all text-sm text-slate-500">
                                  {m.file_name} · {fileSize(m.file_size)}
                                </span>
                              </a>
                            </div>
                            <details className="mt-2">
                              <summary className={`inline-block ${ghostBtn}`}>Rename or delete</summary>
                              <div className="mt-3 flex flex-wrap items-end gap-3 rounded-xl bg-slate-50 p-4">
                                <form action={renameMaterial} className="flex min-w-0 flex-1 flex-wrap gap-2">
                                  <input type="hidden" name="id" value={m.id} />
                                  <input name="title" required maxLength={200} defaultValue={m.title} aria-label="Title" className={`min-w-48 flex-1 ${input}`} />
                                  <button className={primaryBtn}>Save</button>
                                </form>
                                <form action={deleteMaterial}>
                                  <input type="hidden" name="id" value={m.id} />
                                  <button className={dangerBtn}>Delete file</button>
                                </form>
                              </div>
                            </details>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
