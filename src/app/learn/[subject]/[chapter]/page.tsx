import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getChapter } from "@/data/curriculum";
import { getDictionary } from "@/lib/i18n/server";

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

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">💡 {t.explainTitle}</h2>
        <p className="mt-2 text-slate-600">{t.explainSoon}</p>
      </section>

      <section className="mt-4 rounded-2xl border border-dashed border-slate-300 p-6">
        <button disabled className="w-full rounded-full bg-slate-200 px-6 py-3 font-semibold text-slate-500 sm:w-auto">
          📝 {t.takeTest}
        </button>
        <p className="mt-2 text-sm text-slate-500">{t.testSoon}</p>
      </section>
    </article>
  );
}
