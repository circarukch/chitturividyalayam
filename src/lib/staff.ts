import type { Role } from "@/lib/supabase/server";

/** Roles an admin can give to someone they add, in the order they are shown. Students still sign up themselves. */
export const STAFF_ROLES = ["admin", "principal", "teacher"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export const isStaffRole = (r: unknown): r is StaffRole => STAFF_ROLES.includes(r as StaffRole);

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  principal: "Principal",
  teacher: "Teacher",
  student: "Student",
};

/** What each role means, in a line, for the admin adding someone. */
export const ROLE_HINTS: Record<StaffRole, string> = {
  teacher: "A real teacher at the school (not an AI tutor). Their dashboard is being prepared.",
  principal: "The school principal. Their dashboard is being prepared.",
  admin: "Full control: approves students, adds staff, manages subjects and tutors.",
};
