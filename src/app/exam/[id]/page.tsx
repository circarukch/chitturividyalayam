import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ExamForm } from "@/components/ExamForm";
import { getChapter } from "@/data/curriculum";
import { studentView, type Paper } from "@/lib/ai/exam";
import { getDictionary } from "@/lib/i18n/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentProfile } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Test" };

// Written answers are marked in the background after the student submits.
export const maxDuration = 300;

export default async function ExamPage({ params }: PageProps<"/exam/[id]">) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/login?next=/exam/${id}`);
  const admin = createAdminClient();
  if (!admin || !/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { data: attempt } = await admin
    .from("exam_attempts")
    .select("id, user_id, subject, chapter, status, paper, lang")
    .eq("id", id)
    .maybeSingle();
  // Students can only open their own tests.
  if (!attempt || attempt.user_id !== profile.id) notFound();

  const found = getChapter(attempt.subject, attempt.chapter);
  if (!found) notFound();
  const { subject, chapter } = found;
  const { lang, t } = await getDictionary();
  const chapterHref = `/learn/${subject.slug}/${chapter.slug}`;

  if (attempt.status !== "in_progress") {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-2xl font-bold">{t.submittedTitle}</h1>
        <p className="mt-3 text-slate-600">{t.submittedBody}</p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href={chapterHref} className="rounded-full border border-brand px-5 py-2.5 font-semibold text-brand">
            {t.backToChapter}
          </Link>
          <Link href={`${chapterHref}/test`} className="rounded-full bg-brand px-5 py-2.5 font-semibold text-white">
            {t.takeAnother}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm text-slate-500">{subject.name[lang]} · {t.chapter} {chapter.number}</p>
      <h1 className="text-2xl font-bold sm:text-3xl">{chapter.title[attempt.lang === "te" ? "te" : "en"]}</h1>
      <p className="mt-2 mb-6 text-slate-600">{t.untimed}</p>
      <ExamForm
        attemptId={attempt.id}
        questions={studentView(attempt.paper as Paper)}
        lang={attempt.lang}
        t={{
          question: t.question,
          marks: t.marks,
          mark: t.mark,
          yourAnswer: t.yourAnswer,
          submitTest: t.submitTest,
          confirmSubmit: t.confirmSubmit,
          unanswered: t.unanswered,
          savedLocally: t.savedLocally,
          errTestFailed: t.errTestFailed,
        }}
      />
    </div>
  );
}
