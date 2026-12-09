import Link from "next/link";
import { grade8, type Lang } from "@/data/curriculum";

export function SubjectGrid({ lang, chaptersLabel }: { lang: Lang; chaptersLabel: string }) {
  return (
    <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
      {grade8.subjects.map((s) => (
        <li key={s.slug}>
          <Link
            href={`/learn/${s.slug}`}
            className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand hover:shadow-md"
          >
            <span aria-hidden className="text-3xl">{s.icon}</span>
            <span className="mt-3 text-lg font-semibold">{s.name[lang]}</span>
            <span className="mt-1 text-sm text-slate-500">{s.book}</span>
            <span className="mt-auto pt-3 text-sm text-brand">
              {s.chapters.length} {chaptersLabel}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
