import type { Metadata } from "next";
import { SubjectGrid } from "@/components/SubjectGrid";
import { grade8 } from "@/data/curriculum";
import { getDictionary } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Subjects" };

export default async function LearnPage() {
  const { lang, t } = await getDictionary();
  return (
    <div>
      <p className="text-sm text-slate-500">{grade8.board} · {grade8.name[lang]}</p>
      <h1 className="mb-6 text-2xl font-bold sm:text-3xl">{t.chooseSubject}</h1>
      <SubjectGrid lang={lang} chaptersLabel={t.chapters} />
    </div>
  );
}
