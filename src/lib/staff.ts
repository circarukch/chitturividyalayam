import "server-only";
import { redirect } from "next/navigation";
import { getCurrentProfile, isStaff, type Profile } from "@/lib/supabase/server";

/** Sends non-staff away; returns the staff member's profile. */
export async function requireStaff(next: string): Promise<Profile | null> {
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/login?next=${encodeURIComponent(next)}`);
  return isStaff(profile) ? profile : null;
}
