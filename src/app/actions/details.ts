"use server";

import { revalidatePath } from "next/cache";
import { createClient, getProfile } from "@/lib/supabase/server";
import { checkDetails, ID_MAX_BYTES, ID_TYPES, signUpEmailRule } from "@/lib/student-details";
import { studentEmailTaken } from "@/lib/login-email";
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
  const studentEmail = v.student_email || null;
  const emailProblem = signUpEmailRule(me.email, studentEmail, v.parent_email);
  if (emailProblem) return { error: emailProblem };
  if (studentEmail && (await studentEmailTaken(studentEmail, me.id)))
    return { error: "This student email is already used by another account. Please check it." };
  if (!isServiceConfigured) return { error: "Saving isn't switched on yet. Please contact the school." };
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
  // The current grade (students pick it while signing up; after approval only the school changes it).
  const grade = String(input.current_grade_id ?? "");
  if (/^[0-9a-f-]{36}$/i.test(grade)) {
    const { error: gradeError } = await supabase.rpc("set_my_grade", { p_grade: grade });
    if (gradeError) console.error("set_my_grade failed", gradeError.message);
  }
  // The old ID card isn't needed once a new one replaces it.
  if (oldPath) await supabase.storage.from(BUCKET).remove([oldPath]);

  // Both emails are kept by the server (after the checks above), then the consent link is emailed to the parent
  // the first time, or when the parent's email changes, unless a parent already agreed.
  const db = createServiceClient();
  const { data: before } = await db
    .from("profiles")
    .select("parent_email, consent_email_sent_at")
    .eq("id", me.id)
    .single<{ parent_email: string | null; consent_email_sent_at: string | null }>();
  const changed = before?.parent_email !== v.parent_email;
  const { error: emailError } = await db
    .from("profiles")
    .update({ parent_email: v.parent_email, student_email: studentEmail })
    .eq("id", me.id);
  if (emailError) {
    console.error("saving emails failed", emailError);
    return { error: "Your details were saved, but the emails couldn't be. Please check them and save again." };
  }
  if ((changed || !before?.consent_email_sent_at) && !hasConsent((await latestConsents([me.id])).get(me.id))) {
    await emailConsentLink(me.id);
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
  const id = String(formData.get("id"));
  const grade = String(formData.get("current_grade_id") ?? "");
  const supabase = await createClient();
  const { data: student } = await supabase.from("profiles").select("email").eq("id", id).maybeSingle<{ email: string }>();
  if (!student) return { error: "Couldn't find this student." };
  const values = { ...checked.values, student_email: checked.values.student_email || null };
  const emailProblem = signUpEmailRule(student.email, values.student_email, values.parent_email);
  if (emailProblem) return { error: emailProblem };
  if (values.student_email && (await studentEmailTaken(values.student_email, id)))
    return { error: "This student email is already used by another account." };
  const { data, error } = await supabase
    .from("profiles")
    .update({
      ...values,
      ...(/^[0-9a-f-]{36}$/i.test(grade) ? { current_grade_id: grade } : {}),
      details_updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("role", "student")
    .select("id");
  if (error || !data?.length) {
    console.error("admin details update failed", error);
    return { error: "Couldn't save the changes. Please try again." };
  }
  revalidatePath("/admin");
  return { saved: Date.now() };
}
