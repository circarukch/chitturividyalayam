import type { Profile } from "@/lib/supabase/server";

/** Approved students and admins can open lessons and materials. */
export const canLearn = (p: Profile) => p.role === "admin" || p.status === "approved";
