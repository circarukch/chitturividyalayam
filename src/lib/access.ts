import type { Profile } from "@/lib/supabase/server";

/** Approved students and admins can open lessons and materials. */
export const canLearn = (p: Profile) => p.role === "admin" || (p.role === "student" && p.status === "approved");

/** The Principal and Teachers (access on): they view the admin dashboard, and may listen to lessons and tutor voices. */
export const isStaffViewer = (p: Profile) => (p.role === "principal" || p.role === "teacher") && p.status === "approved";

/** Who may play lessons and tutor voices: learners, plus the Principal and Teachers (listen only: no questions, notes or saved progress). */
export const canListen = (p: Profile) => canLearn(p) || isStaffViewer(p);
