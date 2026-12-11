"use server";

import { revalidatePath } from "next/cache";
import { createClient, getProfile } from "@/lib/supabase/server";
import { checkDetails, ID_MAX_BYTES, ID_TYPES } from "@/lib/student-details";
import { emailConsentLink, hasConsent, latestConsents } from "@/lib/consent";
import { createServiceClient, isServiceConfigured } from "@/lib/supabase/admin";

const BUCKET = "school-ids";

export type IdTicket = { path: string; token: string } | { error: string };

/** Step 1 of an ID card upload: a one-time link to send the file into the student's own folder. */
export async function startIdUpload({ fileName, size, type }: { fileName: string; size: number; type: string }): Promise<IdTicket> {
  const me = await getProfile();
  if (me?.role !== "student") return { error: "Please log in again." };
  if (me.status === "approved") return { error: "Your sign-up is already approved. Ask an admin to change your details." };
  if (!size || size > ID_MAX_BYTES) return { error: "The ID card file can be up to 10 MB." };
  if (type && !ID_TYPES.includes(type)) return { error: "Please choose a photo (JPG, PNG) or a PDF of the ID card." };

  const safe = fileName.normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/-+/g, "-").slice(-80) || "id-card";
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(`${me.id}/${crypto.randomUUID()}-${safe}`);
  if (error || !data) {
    console.error("school ID createSignedUploadUrl failed", error);
    return { error: "Couldn't start the upload. Please try again." };
  }
  return { path: data.path, token: data.token };
}

/** Step 2: save the details (and the new ID card, if one was uploaded). */
export async function saveMyDetails(input: Record<string, string>): Promise<{ error?: string }> {
  const me = await getProfile();
  if (me?.role !== "student") return { error: "Please log in again." };
  const checked = checkDetails(input);
  if ("error" in checked) return checked;
  const v = checked.values;
  if (v.parent_email === me.email.toLowerCase())
    return { error: "Please enter your parent's own email, not the one you log in with." };
  const path = input.school_id_path || null;
  if (path && !path.startsWith(`${me.id}/`)) return { error: "Please upload the ID card again." };

  const supabase = await createClient();
  const { data: oldPath, error } = await supabase.rpc("save_my_details", {
    p_student_name: v.student_name,
    p_parent_name: v.parent_name,
    p_parent_mobile: v.parent_mobile,
    p_school_name: v.school_name,
    p_school_id_path: path,
    p_school_id_name: path ? String(input.school_id_name ?? "").slice(0, 200) : null,
  });
  if (error) {
    console.error("save_my_details failed", error);
    if (/ID card is required/.test(error.message)) return { error: "Please add a photo or PDF of the school ID card." };
    if (/Approved/.test(error.message)) return { error: "Your sign-up is already approved. Ask an admin to change your details." };
    return { error: "Couldn't save your details. Please try again." };
  }
  // The old ID card isn't needed once a new one replaces it.
  if (oldPath) await supabase.storage.from(BUCKET).remove([oldPath]);

  // The parent's email is kept by the server, then the consent link is emailed to it
  // the first time, or when the email changes, unless a parent already agreed.
  if (isServiceConfigured) {
    const db = createServiceClient();
    const { data: before } = await db
      .from("profiles")
      .select("parent_email, consent_email_sent_at")
      .eq("id", me.id)
      .single<{ parent_email: string | null; consent_email_sent_at: string | null }>();
    const changed = before?.parent_email !== v.parent_email;
    if (changed) await db.from("profiles").update({ parent_email: v.parent_email }).eq("id", me.id);
    if ((changed || !before?.consent_email_sent_at) && !hasConsent((await latestConsents([me.id])).get(me.id))) {
      await emailConsentLink(me.id);
    }
  }
  revalidatePath("/pending");
  revalidatePath("/admin");
  return {};
}

export type AdminEditState = { error?: string; saved?: number };

/** Admins correct a student's text details. The database allows this for admins only. */
export async function adminEditDetails(_prev: AdminEditState, formData: FormData): Promise<AdminEditState> {
  const me = await getProfile();
  if (me?.role !== "admin") return { error: "Only admins can change details." };
  const checked = checkDetails(formData);
  if ("error" in checked) return checked;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ ...checked.values, details_updated_at: new Date().toISOString() })
    .eq("id", String(formData.get("id")))
    .eq("role", "student")
    .select("id");
  if (error || !data?.length) {
    console.error("admin details update failed", error);
    return { error: "Couldn't save the changes. Please try again." };
  }
  revalidatePath("/admin");
  return { saved: Date.now() };
}
