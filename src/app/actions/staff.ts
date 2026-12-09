"use server";

import { revalidatePath } from "next/cache";
import { getChapter } from "@/data/curriculum";
import type { Paper, WrittenGrade } from "@/lib/ai/exam";
import { MAX_MATERIAL_CHARS, pdfToText } from "@/lib/materials";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient, getCurrentProfile, isStaff, type Role } from "@/lib/supabase/server";

export type ActionState = { error?: string; ok?: boolean };

async function staffOnly() {
  const profile = await getCurrentProfile();
  return isStaff(profile) ? profile : null;
}

/** Saved explanations are written again so they follow the chapter's new material. */
async function refreshExplanations(subject: string, chapter: string) {
  const supabase = await createClient();
  await supabase.from("explanations").delete().match({ subject, chapter });
}

export async function addMaterial(input: {
  subject: string;
  chapter: string;
  title: string;
  text?: string;
  filePath?: string;
  fileName?: string;
  showToStudents: boolean;
}): Promise<ActionState> {
  const profile = await staffOnly();
  if (!profile) return { error: "staff-only" };
  if (!getChapter(input.subject, input.chapter)) return { error: "failed" };
  const title = input.title.trim().slice(0, 200);
  if (!title) return { error: "title" };

  const supabase = await createClient();
  let content = (input.text ?? "").trim();

  if (input.filePath) {
    // Only files in this chapter's folder of the materials bucket.
    if (!input.filePath.startsWith(`${input.subject}/${input.chapter}/`)) return { error: "failed" };
    const { data: file, error } = await supabase.storage.from("materials").download(input.filePath);
    if (error || !file) return { error: "failed" };
    const bytes = new Uint8Array(await file.arrayBuffer());
    try {
      content = input.filePath.toLowerCase().endsWith(".pdf")
        ? await pdfToText(bytes)
        : new TextDecoder().decode(bytes);
    } catch (err) {
      console.error("addMaterial extract", err);
      content = "";
    }
  }
  if (!content && !input.filePath) return { error: "empty" };

  const { error } = await supabase.from("study_materials").insert({
    subject: input.subject,
    chapter: input.chapter,
    title,
    content_text: content.slice(0, MAX_MATERIAL_CHARS),
    file_path: input.filePath ?? null,
    file_name: input.fileName?.slice(0, 200) ?? null,
    show_to_students: input.showToStudents,
    created_by: profile.id,
  });
  if (error) {
    console.error("addMaterial insert", error);
    return { error: "failed" };
  }
  await refreshExplanations(input.subject, input.chapter);
  revalidatePath("/staff/materials");
  return { ok: true };
}

export async function deleteMaterial(formData: FormData) {
  if (!(await staffOnly())) return;
  const id = Number(formData.get("id"));
  const supabase = await createClient();
  const { data: material } = await supabase
    .from("study_materials")
    .select("id, subject, chapter, file_path")
    .eq("id", id)
    .maybeSingle();
  if (!material) return;
  if (material.file_path) await supabase.storage.from("materials").remove([material.file_path]);
  await supabase.from("study_materials").delete().eq("id", id);
  await refreshExplanations(material.subject, material.chapter);
  revalidatePath("/staff/materials");
}

/** Staff confirm or change the AI's draft marks for written answers. */
export async function saveReview(attemptId: string, marks: Record<string, number>): Promise<ActionState> {
  const profile = await staffOnly();
  if (!profile) return { error: "staff-only" };
  const supabase = await createClient();
  const { data: a } = await supabase
    .from("exam_attempts")
    .select("id, status, paper, written_grades, mcq_score")
    .eq("id", attemptId)
    .maybeSingle();
  if (!a || a.status === "in_progress") return { error: "failed" };

  const paper = a.paper as Paper;
  const previous = new Map(((a.written_grades ?? []) as WrittenGrade[]).map((g) => [g.index, g]));
  const grades: WrittenGrade[] = [];
  paper.questions.forEach((q, i) => {
    if (q.type === "mcq") return;
    const raw = Number(marks[i] ?? previous.get(i)?.awarded ?? 0);
    const awarded = Math.min(q.marks, Math.max(0, Math.round((Number.isFinite(raw) ? raw : 0) * 2) / 2));
    grades.push({ index: i, awarded, feedback: previous.get(i)?.feedback ?? "" });
  });
  const written = grades.reduce((sum, g) => sum + g.awarded, 0);

  const { error } = await supabase
    .from("exam_attempts")
    .update({
      written_grades: grades,
      written_score: written,
      total_score: Number(a.mcq_score ?? 0) + written,
      status: "graded",
      staff_reviewed: true,
      reviewed_by: profile.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", attemptId);
  if (error) return { error: "failed" };
  revalidatePath(`/staff/results/${attemptId}`);
  revalidatePath("/staff/results");
  return { ok: true };
}

/** Admins make teachers staff (or change them back). */
export async function setRole(formData: FormData) {
  const profile = await getCurrentProfile();
  if (profile?.role !== "admin") return;
  const userId = String(formData.get("userId"));
  const role = String(formData.get("role")) as Role;
  if (!["student", "staff", "admin"].includes(role) || userId === profile.id) return;
  const admin = createAdminClient();
  if (!admin) return;
  await admin.from("profiles").update({ role }).eq("id", userId);
  revalidatePath("/staff/users");
}
