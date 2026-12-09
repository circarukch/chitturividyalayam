import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/Markdown";
import { ReviewForm } from "@/components/ReviewForm";
import { StatusBadge } from "@/components/StatusBadge";
import { getChapter } from "@/data/curriculum";
import type { Paper, WrittenGrade } from "@/lib/ai/exam";
import { getDictionary } from "@/lib/i18n/server";
import { requireStaff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Test result" };

export default async function ResultPage({ params }: PageProps<"/staff/results/[id]">) {
  const { id } = await params;
  const { lang, t } = await getDictionary();
  if (!(await requireStaff(`/staff/results/${id}`))) {
    return <p className="rounded-2xl bg-amber-50 p-6 text-amber-900">{t.staffOnly}</p>;
  }
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: a } = await supabase
    .from("exam_attempts")
    .select("*, profiles(full_name, school)")
    .eq("id", id)
    .maybeSingle();
  if (!a) notFound();

  const found = getChapter(a.subject, a.chapter);
  const paper = a.paper as Paper;
  const answers = (a.answers ?? {}) as Record<string, string | number>;
  const grades = new Map(((a.written_grades ?? []) as WrittenGrade[]).map((g) => [g.index, g]));
  const student = (Array.isArray(a.profiles) ? a.profiles[0] : a.profiles) as { full_name: string | null; school: string | null } | null;

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/staff/results" className="text-sm text-brand hover:underline">← {t.allResults}</Link>
      <h1 className="mt-2 text-2xl font-bold">{student?.full_name ?? "—"}</h1>
      <p className="text-slate-600">
        {found ? `${found.subject.name[lang]} · ${t.chapter} ${found.chapter.number}: ${found.chapter.title[lang]}` : a.chapter}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4">
        <span className="text-3xl font-bold tabular-nums">{a.total_score ?? "–"} / {a.max_score}</span>
        <StatusBadge status={a.status} reviewed={a.staff_reviewed} t={t} />
        {a.status === "graded" && grades.size > 0 && <span className="text-sm text-slate-500">{t.aiMarks}</span>}
      </div>
      {a.overall_feedback && (
        <p className="mt-3 rounded-xl bg-sky-50 p-4 text-sky-900">
          <span className="font-semibold">{t.overallFeedback}:</span> {a.overall_feedback}
        </p>
      )}

      <ol className="mt-6 space-y-4">
        {paper.questions.map((q, i) => {
          const answer = answers[i];
          const grade = grades.get(i);
          const right = q.type === "mcq" && answer === q.correct_option;
          return (
            <li key={i} className="rounded-2xl border border-slate-200 bg-white p-5" lang={a.lang}>
              <div className="flex items-baseline justify-between text-sm text-slate-500">
                <span className="font-semibold text-brand-dark">{t.question} {i + 1}</span>
                <span className="tabular-nums">
                  {q.type === "mcq" ? (right ? q.marks : 0) : (grade?.awarded ?? "–")} / {q.marks}
                </span>
              </div>
              <Markdown>{q.question}</Markdown>
              {q.type === "mcq" ? (
                <ul className="mt-2 space-y-1 text-sm">
                  {q.options.map((opt, j) => (
                    <li
                      key={j}
                      className={`rounded-lg px-3 py-1.5 ${
                        j === q.correct_option ? "bg-green-50 font-medium text-green-900" : j === answer ? "bg-red-50 text-red-900" : ""
                      }`}
                    >
                      {String.fromCharCode(65 + j)}. {opt}
                      {j === answer && " ← "}
                      {j === answer && (right ? "✓" : "✗")}
                    </li>
                  ))}
                  {answer === undefined && <li className="text-slate-500">{t.notAnswered}</li>}
                </ul>
              ) : (
                <div className="mt-2 space-y-2 text-sm">
                  <div className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3">
                    <span className="block text-xs font-semibold text-slate-500">{t.yourAnswer}</span>
                    {typeof answer === "string" && answer.trim() ? answer : <em className="text-slate-500">{t.notAnswered}</em>}
                  </div>
                  {grade && <p className="text-sky-900">🤖 {grade.feedback}</p>}
                  <details>
                    <summary className="cursor-pointer text-brand">{t.modelAnswer}</summary>
                    <div className="mt-1 text-slate-700"><Markdown>{q.model_answer}</Markdown></div>
                    <p className="mt-1 text-slate-600"><span className="font-semibold">{t.markingGuide}:</span> {q.marking_guide}</p>
                  </details>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {paper.questions.some((q) => q.type !== "mcq") && (
        <section className="sticky bottom-0 -mx-4 mt-6 border-t border-slate-200 bg-white/95 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur">
          <ReviewForm
            attemptId={a.id}
            items={paper.questions
              .map((q, i) => ({ q, i }))
              .filter(({ q }) => q.type !== "mcq")
              .map(({ q, i }) => ({ index: i, max: q.marks, awarded: grades.get(i)?.awarded ?? null }))}
            t={{ question: t.question, reviewMarks: t.reviewMarks, reviewSaved: t.reviewSaved, errFailed: t.errFailed }}
          />
        </section>
      )}
    </div>
  );
}
