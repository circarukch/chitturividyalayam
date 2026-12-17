import "server-only";
import { cache } from "react";
import { createClient, type Profile } from "@/lib/supabase/server";
import { GRADE_COLS, type Grade } from "@/lib/curriculum";

/**
 * Which grades a student may open: their current grade, plus any other grade an admin agreed to.
 * The database checks the same thing (supabase/migrations/0016_current_grade.sql), so a student can't
 * get round it by typing a link: this file only decides what the pages show.
 */
export type GradeRequestStatus = "pending" | "approved" | "declined";
export type GradeRequest = {
  id: string;
  student_id: string;
  grade_id: string;
  status: GradeRequestStatus;
  reason: string | null;
  created_at: string;
  decided_at: string | null;
};
export const REQUEST_COLS = "id, student_id, grade_id, status, reason, created_at, decided_at";

export type GradeAccess = {
  /** Null until the student picks one. */
  currentId: string | null;
  /** The grades they may open: current grade first, then the ones an admin agreed to. */
  open: string[];
  requests: GradeRequest[];
};

/** Every grade (names only), in order. Anyone signed in may read these, so students can pick theirs at sign-up. */
export const allGrades = cache(async (): Promise<Grade[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("grades").select(GRADE_COLS).order("position").order("name").returns<Grade[]>();
  return data ?? [];
});

/** One student's current grade and requests. Students read their own; admins, the Principal and Teachers anyone's. */
export const gradeAccess = cache(async (studentId: string): Promise<GradeAccess> => {
  const supabase = await createClient();
  const [{ data: p }, { data: reqs }] = await Promise.all([
    supabase.from("profiles").select("current_grade_id").eq("id", studentId).maybeSingle<{ current_grade_id: string | null }>(),
    supabase
      .from("grade_requests")
      .select(REQUEST_COLS)
      .eq("student_id", studentId)
      .order("created_at", { ascending: false })
      .returns<GradeRequest[]>(),
  ]);
  const currentId = p?.current_grade_id ?? null;
  const requests = reqs ?? [];
  const open = [
    ...(currentId ? [currentId] : []),
    ...requests.filter((r) => r.status === "approved" && r.grade_id !== currentId).map((r) => r.grade_id),
  ];
  return { currentId, open, requests };
});

/**
 * For a learning page: the grades this person may open, or null for "every grade" (admins, and an admin's
 * preview of "any student"). A student who hasn't picked a grade yet gets an empty list until they pick.
 */
export async function openGradesFor(profile: Profile | null, isAdminViewer: boolean): Promise<GradeAccess | null> {
  if (!profile) return isAdminViewer ? null : { currentId: null, open: [], requests: [] };
  if (profile.role !== "student") return null;
  return gradeAccess(profile.id);
}

export const STATUS_LABEL: Record<GradeRequestStatus, string> = {
  pending: "Waiting for the school",
  approved: "Access given",
  declined: "Not given",
};
