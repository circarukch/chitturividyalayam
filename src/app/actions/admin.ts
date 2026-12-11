"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hasConsent, latestConsents } from "@/lib/consent";
import { getProfile } from "@/lib/supabase/server";
import { createClient } from "@/lib/supabase/server";

const DECISIONS = { approve: "approved", reject: "rejected", wait: "pending" } as const;

/**
 * Set a student's sign-up to Approved, Rejected or back to Waiting. Admins can move a student
 * between any of the three, for example to undo a rejection made by mistake.
 * Database rules also allow this for admins only.
 */
export async function decide(formData: FormData) {
  const me = await getProfile();
  if (me?.role !== "admin") return;
  const id = String(formData.get("id"));
  const status = DECISIONS[String(formData.get("decision")) as keyof typeof DECISIONS];
  if (!status) return;
  const tab = String(formData.get("tab") ?? "");
  // A student can only be approved once a parent has given consent (online, or recorded by an admin).
  if (status === "approved" && !hasConsent((await latestConsents([id])).get(id))) {
    redirect(
      `/admin?${tab && tab !== "pending" ? `tab=${tab}&` : ""}msg=${encodeURIComponent("A parent needs to give consent before this student can be approved.")}`,
    );
  }
  const supabase = await createClient();
  await supabase
    .from("profiles")
    .update(
      status === "pending"
        ? { status, decided_at: null, decided_by: null }
        : { status, decided_at: new Date().toISOString(), decided_by: me.id },
    )
    .eq("id", id)
    .eq("role", "student");
  revalidatePath("/admin");
}
