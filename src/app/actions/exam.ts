"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { getChapter } from "@/data/curriculum";
import { isAiConfigured } from "@/lib/ai/client";
import {
  EXAM_FORMATS,
  MARKS,
  generatePaper,
  gradeWritten,
  type ExamFormat,
  type Paper,
} from "@/lib/ai/exam";
import { getLang } from "@/lib/i18n/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentProfile } from "@/lib/supabase/server";

const EXAM_DAILY_LIMIT = Number(process.env.EXAM_DAILY_LIMIT ?? 5);

export type StartExamState = { error?: string };

export async function startExam(_prev: StartExamState, formData: FormData): Promise<StartExamState> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "login-required" };
  const admin = createAdminClient();
  if (!admin || !isAiConfigured) return { error: "not-configured" };

  const found = getChapter(String(formData.get("subject")), String(formData.get("chapter")));
  if (!found) return { error: "failed" };
  const format = String(formData.get("format")) as ExamFormat;
  if (!EXAM_FORMATS.includes(format)) return { error: "failed" };
  const { subject, chapter } = found;
  const lang = await getLang();

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count } = await admin
    .from("exam_attempts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", profile.id)
    .gte("created_at", since);
  if ((count ?? 0) >= EXAM_DAILY_LIMIT) return { error: "daily-limit" };

  const [{ data: materials }, { data: previous }] = await Promise.all([
    admin
      .from("study_materials")
      .select("title, content_text")
      .match({ subject: subject.slug, chapter: chapter.slug })
      .order("created_at"),
    admin
      .from("exam_attempts")
      .select("paper")
      .match({ user_id: profile.id, subject: subject.slug, chapter: chapter.slug })
      .order("created_at", { ascending: false })
      .limit(5),
  ]);
  const seen = (previous ?? [])
    .flatMap((a) => (a.paper as Paper).questions.map((q) => q.question))
    .slice(0, 50);

  let paper: Paper;
  try {
    paper = await generatePaper({ subject, chapter, lang, format, materials: materials ?? [], seen });
  } catch (err) {
    console.error("startExam", err);
    return { error: "failed" };
  }

  const maxScore = paper.questions.reduce((sum, q) => sum + q.marks, 0);
  const { data: attempt, error } = await admin
    .from("exam_attempts")
    .insert({
      user_id: profile.id,
      subject: subject.slug,
      chapter: chapter.slug,
      lang,
      format,
      paper,
      max_score: maxScore,
    })
    .select("id")
    .single();
  if (error || !attempt) {
    console.error("startExam insert", error);
    return { error: "failed" };
  }
  await admin.from("ai_usage").insert({
    user_id: profile.id,
    kind: "exam",
    subject: subject.slug,
    chapter: chapter.slug,
  });

  redirect(`/exam/${attempt.id}`);
}

export type SubmitExamState = { error?: string };

export async function submitExam(
  attemptId: string,
  answers: Record<string, string | number>,
): Promise<SubmitExamState> {
  const profile = await getCurrentProfile();
  const admin = createAdminClient();
  if (!profile || !admin) return { error: "login-required" };

  const { data: attempt } = await admin
    .from("exam_attempts")
    .select("id, user_id, status, paper, lang")
    .eq("id", attemptId)
    .maybeSingle();
  if (!attempt || attempt.user_id !== profile.id) return { error: "failed" };
  if (attempt.status !== "in_progress") redirect(`/exam/${attemptId}`);

  const paper = attempt.paper as Paper;
  // Keep only answers to questions on this paper, in the right shape.
  const clean: Record<string, string | number> = {};
  paper.questions.forEach((q, i) => {
    const a = answers[i];
    if (q.type === "mcq" && typeof a === "number" && a >= 0 && a <= 3) clean[i] = a;
    if (q.type !== "mcq" && typeof a === "string") clean[i] = a.slice(0, 5000);
  });

  const mcqScore = paper.questions.reduce(
    (sum, q, i) => sum + (q.type === "mcq" && clean[i] === q.correct_option ? MARKS.mcq : 0),
    0,
  );
  const hasWritten = paper.questions.some((q) => q.type !== "mcq");

  const { error } = await admin
    .from("exam_attempts")
    .update({
      answers: clean,
      status: hasWritten ? "submitted" : "graded",
      mcq_score: mcqScore,
      written_score: hasWritten ? null : 0,
      total_score: hasWritten ? null : mcqScore,
      submitted_at: new Date().toISOString(),
      graded_at: hasWritten ? null : new Date().toISOString(),
    })
    .eq("id", attemptId)
    .eq("status", "in_progress");
  if (error) return { error: "failed" };

  if (hasWritten) {
    // Marking written answers takes a little while, so do it after replying to the student.
    after(async () => {
      try {
        const { grades, overall } = await gradeWritten(paper, clean, attempt.lang);
        const written = grades.reduce((sum, g) => sum + g.awarded, 0);
        await admin
          .from("exam_attempts")
          .update({
            status: "graded",
            written_grades: grades,
            overall_feedback: overall,
            written_score: written,
            total_score: mcqScore + written,
            graded_at: new Date().toISOString(),
          })
          .eq("id", attemptId);
      } catch (err) {
        console.error("gradeWritten", err);
        await admin.from("exam_attempts").update({ status: "grading_failed" }).eq("id", attemptId);
      }
    });
  }

  redirect(`/exam/${attemptId}`);
}
