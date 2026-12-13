import "server-only";
import { contextText } from "@/lib/ai/tutor";
import { lessonOutline } from "@/lib/ai/planning";
import { LESSON_TAG } from "@/lib/ai/client";
import { chapterNumberLabel } from "@/lib/chapter-label";
import { getCurriculum } from "@/lib/curriculum";
import { chapterMaterials } from "@/lib/material-text";
import { createServiceClient } from "@/lib/supabase/admin";
import { chapterInfo } from "@/lib/tutor-server";
import { LANG_NAME_EN, type Lang } from "@/lib/tutors";
import type { UsageContext } from "@/lib/usage/log";
import type { PlanTarget } from "@/lib/teaching-plans";

/** A readable name for what is being planned, e.g. `English, Chapter 3: "Wit & Wisdom"`. */
export async function targetName(t: PlanTarget): Promise<string | null> {
  if (t.kind === "all") return "every lesson";
  const curriculum = await getCurriculum();
  for (const g of curriculum)
    for (const s of g.subjects) {
      if (t.kind === "subject" && s.id === t.id) return `${g.name} ${s.name_en} (all its chapters)`;
      const c = t.kind === "chapter" ? s.chapters.find((x) => x.id === t.id) : undefined;
      if (c) return `${g.name} ${s.name_en}, ${chapterNumberLabel(c)}: "${c.title_en}"`;
    }
  return null;
}

/**
 * What the tutor knows when planning: the chapter's study material and its current lesson outline (for a chapter),
 * the chapter list (for a subject or every lesson), the plans already saved, and what students wrote.
 */
export async function planningContext(t: PlanTarget, usage: UsageContext): Promise<string> {
  const db = createServiceClient();
  const curriculum = await getCurriculum();
  const parts: string[] = [];
  let subjectId: string | null = null;
  let chapterIds: string[] = [];

  if (t.kind === "chapter") {
    const info = await chapterInfo(t.id);
    if (!info) return "";
    subjectId = info.subject.id;
    chapterIds = [t.id];
    const materials = await chapterMaterials(t.id, { ...usage, activity: "material_read", chapterId: t.id });
    parts.push(contextText({ grade: info.grade, subject: info.subject, chapter: info.chapter, materials }));
    const { data: lessons } = await db
      .from("lessons")
      .select("lang, body")
      .eq("chapter_id", t.id)
      .eq("model", LESSON_TAG)
      .returns<{ lang: Lang; body: string }[]>();
    const lesson = lessons?.find((l) => l.lang === "en") ?? lessons?.[0];
    parts.push(
      lesson
        ? `The lesson you already wrote for this chapter (${LANG_NAME_EN[lesson.lang]}), as an outline of its headings and Think questions:\n<lesson_outline>\n${lessonOutline(lesson.body)}\n</lesson_outline>`
        : "You have not written a lesson for this chapter yet.",
    );
  } else {
    const lines: string[] = [];
    for (const g of curriculum)
      for (const s of g.subjects) {
        if (t.kind === "subject" && s.id !== t.id) continue;
        if (t.kind === "subject") subjectId = s.id;
        chapterIds.push(...s.chapters.map((c) => c.id));
        lines.push(`${g.name} ${s.name_en}${s.book ? ` (textbook: ${s.book})` : ""}:`);
        for (const c of s.chapters) lines.push(`  - ${chapterNumberLabel(c)}: ${c.title_en}`);
      }
    parts.push(`${t.kind === "subject" ? "The subject's chapters" : "Every subject and chapter on the website"}:\n${lines.join("\n") || "(none yet)"}`);
  }

  // Plans already agreed that apply here.
  const keys = ["all", ...(subjectId ? [`subject:${subjectId}`] : []), ...(t.kind === "chapter" ? [`chapter:${t.id}`] : [])];
  const { data: plans } = await db.from("teaching_plans").select("target, plan").in("target", keys).returns<{ target: string; plan: string }[]>();
  const saved = keys
    .map((k) => plans?.find((p) => p.target === k))
    .filter((p): p is { target: string; plan: string } => Boolean(p?.plan.trim()))
    .map((p) => `<saved_plan for="${p.target === "all" ? "every lesson" : p.target.startsWith("subject") ? "this subject" : "this chapter"}">\n${p.plan.trim()}\n</saved_plan>`);
  parts.push(saved.length ? `Teaching plans already saved:\n${saved.join("\n")}` : "No teaching plan has been saved yet.");

  // What students wrote while listening (no names), newest first.
  if (chapterIds.length) {
    const { data: notes } = await db
      .from("lesson_notes")
      .select("kind, body, chapter_id")
      .in("chapter_id", chapterIds.slice(0, 200))
      .neq("body", "")
      .order("updated_at", { ascending: false })
      .limit(40)
      .returns<{ kind: "comment" | "doubt"; body: string; chapter_id: string }[]>();
    if (notes?.length)
      parts.push(
        "What students wrote in their notes while listening:\n" +
          notes.map((n) => `<student_note kind="${n.kind === "doubt" ? "doubt" : "comment or suggestion"}">${n.body.slice(0, 600)}</student_note>`).join("\n"),
      );
  }
  return parts.join("\n\n");
}
