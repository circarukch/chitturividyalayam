import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { getCurriculum } from "@/lib/curriculum";
import { requireProfile } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Home" };

export default async function StudentHome() {
  const profile = await requireProfile((p) => p.role === "student" && p.status === "approved");
  const subjects = await getCurriculum();
  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar email={profile.email} />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-2xl font-bold sm:text-3xl">Choose a subject</h1>
        <p className="mt-1 text-slate-600">Class 8 · CBSE · సబ్జెక్టును ఎంచుకోండి</p>
        {!subjects.length && <p className="mt-6 text-slate-600">Subjects will appear here soon.</p>}
        <ul className="mt-6 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
          {subjects.map((s) => (
            <li key={s.id}>
              <Link
                href={`/learn/${s.id}`}
                className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand hover:shadow-md"
              >
                <span aria-hidden className="text-3xl">{s.icon}</span>
                <span className="mt-3 text-lg font-semibold">{s.name_en}</span>
                <span lang="te" className="text-slate-600">{s.name_te}</span>
                <span className="mt-1 text-sm text-slate-500">{s.book}</span>
                <span className="mt-auto pt-3 text-sm text-brand">{s.chapters.length} chapters</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
