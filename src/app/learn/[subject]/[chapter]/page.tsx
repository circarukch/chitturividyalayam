import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { getChapter } from "@/data/curriculum";
import { canLearn } from "@/lib/access";
import { fileIcon, fileSize, MATERIAL_COLUMNS, type Material } from "@/lib/materials";
import { createClient, requireProfile } from "@/lib/supabase/server";

export async function generateMetadata({ params }: PageProps<"/learn/[subject]/[chapter]">): Promise<Metadata> {
  const { subject, chapter } = await params;
  return { title: getChapter(subject, chapter)?.chapter.title.en ?? "Chapter" };
}

export default async function ChapterPage({ params }: PageProps<"/learn/[subject]/[chapter]">) {
  const me = await requireProfile(canLearn);
  const p = await params;
  const found = getChapter(p.subject, p.chapter);
  if (!found) notFound();
  const { subject, chapter } = found;

  const supabase = await createClient();
  const { data } = await supabase
    .from("materials")
    .select(MATERIAL_COLUMNS)
    .eq("subject", subject.slug)
    .eq("chapter", chapter.slug)
    .order("created_at", { ascending: true })
    .returns<Material[]>();
  const materials = data ?? [];

  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar email={me.email} label={me.role === "admin" ? "Admin" : undefined} />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <Link href={`/learn/${subject.slug}`} className="text-sm text-brand hover:underline">
          ← {subject.name.en}
        </Link>
        <p className="mt-3 text-sm font-semibold uppercase text-slate-500">
          {chapter.part ? `Part ${chapter.part} · ` : ""}Chapter {chapter.number}
        </p>
        <h1 className="text-2xl font-bold sm:text-3xl">{chapter.title.en}</h1>
        <p lang="te" className="mt-1 text-lg text-slate-600">{chapter.title.te}</p>

        <h2 className="mt-8 mb-3 text-lg font-semibold">Study materials</h2>
        {!materials.length ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-slate-600">
            Your teachers haven&apos;t added files for this chapter yet. Please check back soon.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {materials.map((m) => (
              <li key={m.id}>
                <a href={`/materials/${m.id}`} target="_blank" rel="noopener" className="flex items-center gap-4 p-4 hover:bg-slate-50">
                  <span aria-hidden className="text-3xl">{fileIcon(m.file_name)}</span>
                  <span className="mr-auto min-w-0">
                    <span className="block break-words font-medium">{m.title}</span>
                    <span className="block text-sm text-slate-500">{fileSize(m.file_size)}</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white">Open</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
