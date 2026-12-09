import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Explainer } from "@/components/Explainer";
import { getChapter } from "@/data/curriculum";
import { getDictionary } from "@/lib/i18n/server";
import { createClient, getCurrentProfile } from "@/lib/supabase/server";

export async function generateMetadata({ params }: PageProps<"/learn/[subject]/[chapter]">): Promise<Metadata> {
  const { subject, chapter } = await params;
  const found = getChapter(subject, chapter);
  return { title: found ? found.chapter.title.en : "Chapter" };
}

export default async function ChapterPage({ params }: PageProps<"/learn/[subject]/[chapter]">) {
  const { subject: subjectSlug, chapter: chapterSlug } = await params;
  const found = getChapter(subjectSlug, chapterSlug);
  if (!found) notFound();
  const { subject, chapter } = found;
  const { lang, t } = await getDictionary();
  const materials = await getMaterials(subject.slug, chapter.slug);

  return (
    <article className="mx-auto max-w-3xl">
      <Link href={`/learn/${subject.slug}`} className="text-sm text-brand hover:underline">
        ← {subject.name[lang]}
      </Link>
      <p className="mt-3 text-sm text-slate-500">
        {chapter.part ? `${t.part} ${chapter.part} · ` : ""}
        {t.chapter} {chapter.number}
      </p>
      <h1 className="text-2xl font-bold sm:text-3xl">{chapter.title[lang]}</h1>
      {lang === "te" && <p className="mt-1 text-slate-500" lang="en">{chapter.title.en}</p>}

      <div className="mt-6">
        <Explainer subject={subject.slug} chapter={chapter.slug} lang={lang} t={t} key={lang} />
      </div>

      {materials.length > 0 && (
        <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-2 font-semibold">📚 {t.materials}</h2>
          <ul className="space-y-2">
            {materials.map((m) => (
              <li key={m.id}>
                {m.url ? (
                  <a href={m.url} target="_blank" rel="noopener" className="text-brand underline-offset-2 hover:underline">
                    📄 {m.title}
                  </a>
                ) : (
                  <details>
                    <summary className="cursor-pointer text-brand">📝 {m.title}</summary>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{m.content_text}</p>
                  </details>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-4 rounded-2xl border border-dashed border-slate-300 p-6">
        <Link
          href={`/learn/${subject.slug}/${chapter.slug}/test`}
          className="block w-full rounded-full bg-accent px-6 py-3 text-center font-semibold text-slate-900 hover:brightness-95 sm:inline-block sm:w-auto"
        >
          📝 {t.takeTest}
        </Link>
        <p className="mt-2 text-sm text-slate-500">{t.testSoon}</p>
      </section>
    </article>
  );
}

/** Materials staff have shared for this chapter, with short-lived links to any files. */
async function getMaterials(subject: string, chapter: string) {
  if (!(await getCurrentProfile())) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("study_materials")
    .select("id, title, content_text, file_path")
    .match({ subject, chapter, show_to_students: true })
    .order("created_at");
  return Promise.all(
    (data ?? []).map(async (m) => {
      let url: string | null = null;
      if (m.file_path) {
        const { data: signed } = await supabase.storage.from("materials").createSignedUrl(m.file_path, 60 * 60);
        url = signed?.signedUrl ?? null;
      }
      return { id: m.id, title: m.title, content_text: m.file_path ? "" : m.content_text, url };
    }),
  );
}
