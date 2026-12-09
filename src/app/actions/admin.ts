"use server";

import { revalidatePath } from "next/cache";
import { getProfile } from "@/lib/supabase/server";
import { createClient } from "@/lib/supabase/server";

/** Approve or reject a student's sign-up. Database rules also allow this for admins only. */
export async function decide(formData: FormData) {
  const me = await getProfile();
  if (me?.role !== "admin") return;
  const id = String(formData.get("id"));
  const status = formData.get("decision") === "approve" ? "approved" : "rejected";
  const supabase = await createClient();
  await supabase
    .from("profiles")
    .update({ status, decided_at: new Date().toISOString(), decided_by: me.id })
    .eq("id", id)
    .eq("role", "student");
  revalidatePath("/admin");
}
