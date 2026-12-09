import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSubject, grade8 } from "@/data/curriculum";
import { getDictionary } from "@/lib/i18n/server";

export function generateStaticParams() {
  return grade8.subjects.map((s) => ({ subject: s.slug }));
}

export async function generateMetadata({ params }: PageProps<"/learn/[subject]">): Promise<Metadata> {
  const subject = getSubject((await params).subject);
  return { title: subject ? `${subject.name.en} – Class 8` : "Subject" };
}

export default async function SubjectPage({ params }: PageProps<"/learn/[subject]">) {
  const subject = getSubject((await params).subject);
  if (!subject) notFound();
  const { lang, t } = await getDictionary();

  const parts = [...new Set(subject.chapters.map((c) => c.part))];

  return (
    <div>
      <Link href="/learn" className="text-sm text-brand hover:underline">← {t.backToSubjects}</Link>
      <h1 className="mt-2 flex items-center gap-3 text-2xl font-bold sm:text-3xl">
        <span aria-hidden>{subject.icon}</span> {subject.name[lang]}
      </h1>
      <p className="mt-1 text-slate-500">NCERT · {subject.book}</p>

      <h2 className="mt-8 mb-3 font-semibold">{t.chooseChapter}</h2>
      {parts.map((part) => (
        <section key={part ?? "all"} className="mb-6">
          {part && <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">{t.part} {part}</h3>}
          <ol className="grid gap-3 md:grid-cols-2">
            {subject.chapters
              .filter((c) => c.part === part)
              .map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/learn/${subject.slug}/${c.slug}`}
                    className="flex min-h-16 items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-brand hover:shadow-md"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-light font-semibold text-brand-dark">
                      {c.number}
                    </span>
                    <span className="font-medium">{c.title[lang]}</span>
                  </Link>
                </li>
              ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
