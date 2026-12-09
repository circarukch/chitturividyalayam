import type { Metadata } from "next";
import Link from "next/link";
import { deleteMaterial } from "@/app/actions/materials";
import { AdminNav } from "@/components/AdminNav";
import { TopBar } from "@/components/TopBar";
import { UploadMaterialForm } from "@/components/UploadMaterialForm";
import { getSubject, grade8 } from "@/data/curriculum";
import { fileIcon, fileSize, MATERIAL_COLUMNS, type Material } from "@/lib/materials";
import { createClient, requireProfile } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Study materials" };

export default async function AdminMaterialsPage({ searchParams }: PageProps<"/admin/materials">) {
  const me = await requireProfile((p) => p.role === "admin");
  const { subject: subjectParam } = await searchParams;
  const subject = getSubject(String(subjectParam ?? "")) ?? grade8.subjects[0];

  const supabase = await createClient();
  const { data } = await supabase
    .from("materials")
    .select(MATERIAL_COLUMNS)
    .eq("subject", subject.slug)
    .order("created_at", { ascending: false })
    .returns<Material[]>();
  const materials = data ?? [];

  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar email={me.email} label="Admin" />
      <AdminNav current="/admin/materials" />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-2xl font-bold sm:text-3xl">Study materials</h1>
        <p className="mt-1 text-slate-600">Class 8 · CBSE. Approved students see these under each chapter.</p>

        <h2 className="mt-8 mb-3 text-lg font-semibold">Upload a file</h2>
        <UploadMaterialForm key={subject.slug} defaultSubject={subject.slug} />

        <h2 className="mt-10 mb-3 text-lg font-semibold">Uploaded</h2>
        <nav className="flex gap-2 overflow-x-auto" aria-label="Choose subject">
          {grade8.subjects.map((s) => (
            <Link
              key={s.slug}
              href={`/admin/materials?subject=${s.slug}`}
              aria-current={s.slug === subject.slug ? "page" : undefined}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                s.slug === subject.slug ? "bg-brand text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"
              }`}
            >
              {s.icon} {s.name.en}
            </Link>
          ))}
        </nav>

        {!materials.length ? (
          <p className="mt-6 text-slate-600">Nothing uploaded for {subject.name.en} yet.</p>
        ) : (
          <div className="mt-6 space-y-6">
            {subject.chapters
              .map((c) => ({ c, items: materials.filter((m) => m.chapter === c.slug) }))
              .filter(({ items }) => items.length)
              .map(({ c, items }) => (
                <section key={c.slug}>
                  <h3 className="mb-2 font-semibold text-slate-800">
                    {c.part ? `Part ${c.part} · ` : ""}Chapter {c.number}: {c.title.en}
                  </h3>
                  <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
                    {items.map((m) => (
                      <li key={m.id} className="flex flex-wrap items-center gap-3 p-4">
                        <span aria-hidden className="text-2xl">{fileIcon(m.file_name)}</span>
                        <a href={`/materials/${m.id}`} target="_blank" rel="noopener" className="mr-auto min-w-0 hover:underline">
                          <span className="block break-words font-medium">{m.title}</span>
                          <span className="block break-all text-sm text-slate-500">{m.file_name} · {fileSize(m.file_size)}</span>
                        </a>
                        <form action={deleteMaterial}>
                          <input type="hidden" name="id" value={m.id} />
                          <button className="rounded-full border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
                            Delete
                          </button>
                        </form>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
          </div>
        )}
      </main>
    </div>
  );
}
