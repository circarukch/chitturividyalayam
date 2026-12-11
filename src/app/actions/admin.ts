"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hasConsent, latestConsents } from "@/lib/consent";
import { getProfile } from "@/lib/supabase/server";
import { createClient } from "@/lib/supabase/server";

/** Approve or reject a student's sign-up. Database rules also allow this for admins only. */
export async function decide(formData: FormData) {
  const me = await getProfile();
  if (me?.role !== "admin") return;
  const id = String(formData.get("id"));
  const status = formData.get("decision") === "approve" ? "approved" : "rejected";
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
    .update({ status, decided_at: new Date().toISOString(), decided_by: me.id })
    .eq("id", id)
    .eq("role", "student");
  revalidatePath("/admin");
}
