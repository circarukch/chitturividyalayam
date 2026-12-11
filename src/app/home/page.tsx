import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { getCurriculum, gradeLabel } from "@/lib/curriculum";
import { requireProfile } from "@/lib/supabase/server";
import { myTutor } from "@/lib/tutor-server";

export const metadata: Metadata = { title: "Home" };

export default async function StudentHome() {
  const profile = await requireProfile((p) => p.role === "student" && p.status === "approved");
  const [curriculum, { tutor, chosen }] = await Promise.all([getCurriculum(), myTutor(profile)]);
  const grades = curriculum.filter((g) => g.subjects.length);
  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar email={profile.email} />
      <main className="mx-auto max-w-5xl px-4 py-8">
        {tutor && (
          <Link
            href="/tutors?back=/home"
            className="mb-8 flex items-center gap-4 rounded-3xl bg-gradient-to-r from-brand to-logo-sky p-5 text-white shadow-sm hover:shadow-md"
          >
            <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-white/95 text-3xl">{tutor.avatar}</span>
            <span className="mr-auto">
              <span className="block text-sm text-white/80">{chosen ? "Your AI tutor" : "Pick your AI tutor"}</span>
              <span className="block text-lg font-bold">
                {chosen ? tutor.name : "Choose who explains your lessons"}
              </span>
              <span className="block text-sm text-white/90">
                {chosen ? "Open any chapter and your tutor will explain it, in English or Telugu." : "Hear each tutor's voice and pick the one you like."}
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-semibold text-brand-dark">
              {chosen ? "Change" : "Choose"}
            </span>
          </Link>
        )}
        <h1 className="text-2xl font-bold sm:text-3xl">Choose a subject</h1>
        <p lang="te" className="mt-1 text-slate-600">సబ్జెక్టును ఎంచుకోండి</p>
        {!grades.length && <p className="mt-6 text-slate-600">Subjects will appear here soon.</p>}
        {grades.map((g) => (
          <section key={g.id} className="mt-6">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">🎓 {gradeLabel(g)}</h2>
            <ul className="mt-3 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
              {g.subjects.map((s) => (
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
          </section>
        ))}
      </main>
    </div>
  );
}
