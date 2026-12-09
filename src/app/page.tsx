import Link from "next/link";
import { SubjectGrid } from "@/components/SubjectGrid";
import { grade8 } from "@/data/curriculum";
import { getDictionary } from "@/lib/i18n/server";

export default async function Home() {
  const { lang, t } = await getDictionary();
  const features = [
    { icon: "💡", title: t.feature1Title, body: t.feature1Body },
    { icon: "🗣️", title: t.feature2Title, body: t.feature2Body },
    { icon: "📝", title: t.feature3Title, body: t.feature3Body },
  ];

  return (
    <div className="space-y-12">
      <section className="rounded-3xl bg-gradient-to-br from-brand to-brand-dark px-6 py-10 text-white sm:px-10 sm:py-16">
        <p className="mb-3 inline-block rounded-full bg-white/15 px-3 py-1 text-sm">
          {grade8.board} · {grade8.name[lang]}
        </p>
        <h1 className="max-w-2xl text-3xl font-bold sm:text-5xl">{t.heroTitle}</h1>
        <p className="mt-4 max-w-2xl text-base text-white/90 sm:text-lg">{t.heroBody}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/learn" className="rounded-full bg-white px-6 py-3 font-semibold text-brand-dark hover:bg-brand-light">
            {t.startLearning}
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {features.map((f) => (
          <div key={f.title} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div aria-hidden className="text-3xl">{f.icon}</div>
            <h2 className="mt-3 font-semibold">{f.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{f.body}</p>
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-4 text-xl font-bold">{t.subjects}</h2>
        <SubjectGrid lang={lang} chaptersLabel={t.chapters} />
      </section>
    </div>
  );
}
