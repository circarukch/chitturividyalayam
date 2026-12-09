import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { getSubject } from "@/data/curriculum";
import { canLearn } from "@/lib/access";
import { createClient, requireProfile } from "@/lib/supabase/server";

export async function generateMetadata({ params }: PageProps<"/learn/[subject]">): Promise<Metadata> {
  const { subject } = await params;
  return { title: getSubject(subject)?.name.en ?? "Subject" };
}

export default async function SubjectPage({ params }: PageProps<"/learn/[subject]">) {
  const me = await requireProfile(canLearn);
  const subject = getSubject((await params).subject);
  if (!subject) notFound();

  const supabase = await createClient();
  const { data } = await supabase.from("materials").select("chapter").eq("subject", subject.slug);
  const counts = new Map<string, number>();
  for (const row of data ?? []) counts.set(row.chapter, (counts.get(row.chapter) ?? 0) + 1);

  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar email={me.email} label={me.role === "admin" ? "Admin" : undefined} />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Link href={me.role === "admin" ? "/admin/materials" : "/home"} className="text-sm text-brand hover:underline">
          ← {me.role === "admin" ? "Back to admin" : "All subjects"}
        </Link>
        <h1 className="mt-3 text-2xl font-bold sm:text-3xl">
          <span aria-hidden>{subject.icon}</span> {subject.name.en}
        </h1>
        <p lang="te" className="mt-1 text-slate-600">{subject.name.te} · {subject.book}</p>

        <ol className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {subject.chapters.map((c) => {
            const n = counts.get(c.slug) ?? 0;
            return (
              <li key={c.slug}>
                <Link href={`/learn/${subject.slug}/${c.slug}`} className="flex items-center gap-4 p-4 hover:bg-slate-50">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-light font-bold text-brand-dark">
                    {c.number}
                  </span>
                  <span className="mr-auto min-w-0">
                    {c.part && <span className="block text-xs font-semibold uppercase text-slate-500">Part {c.part}</span>}
                    <span className="block font-medium">{c.title.en}</span>
                    <span lang="te" className="block text-sm text-slate-600">{c.title.te}</span>
                  </span>
                  <span className={`shrink-0 text-sm ${n ? "text-brand" : "text-slate-400"}`}>
                    {n ? `${n} file${n > 1 ? "s" : ""}` : "No files yet"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </main>
    </div>
  );
}
