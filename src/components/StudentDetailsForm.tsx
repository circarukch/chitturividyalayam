"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { saveMyDetails, startIdUpload } from "@/app/actions/details";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/config";
import { checkDetails, ID_ACCEPT, ID_MAX_BYTES, signUpEmailRule, TEXT_FIELDS, type DetailsInput } from "@/lib/student-details";

const field =
  "w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-brand focus:outline-none disabled:bg-slate-100";

/** The student's details and school ID card. Used for the first fill-in and for later edits. */
export function StudentDetailsForm({
  initial,
  idName,
  editing,
  signUpEmail,
  grades,
  gradeId,
}: {
  /** The grades to choose the current grade from, and the one already chosen. */
  grades: { id: string; name: string; board: string }[];
  gradeId?: string | null;
  /** The email the account was created with. It must be the student's or the parent's email. */
  signUpEmail: string;
  initial?: Partial<DetailsInput>;
  /** File name of the ID card already uploaded, if any. */
  idName?: string | null;
  editing?: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<{ busy?: string; error?: string }>({});

  async function submit(fd: FormData) {
    const checked = checkDetails(fd);
    if ("error" in checked) return setStatus(checked);
    const emailProblem = signUpEmailRule(signUpEmail, checked.values.student_email || null, checked.values.parent_email);
    if (emailProblem) return setStatus({ error: emailProblem });
    const grade = String(fd.get("current_grade_id") ?? "");
    if (!grade) return setStatus({ error: "Please choose the student's current grade." });
    const file = fd.get("school_id");
    const picked = file instanceof File && file.size > 0 ? file : null;
    if (!picked && !idName) return setStatus({ error: "Please add a photo or PDF of the school ID card." });
    if (picked && picked.size > ID_MAX_BYTES) return setStatus({ error: "The ID card file can be up to 10 MB. Try a smaller photo." });

    let upload: { school_id_path?: string; school_id_name?: string } = {};
    if (picked) {
      setStatus({ busy: "Uploading ID card…" });
      const ticket = await startIdUpload({ fileName: picked.name, size: picked.size, type: picked.type });
      if ("error" in ticket) return setStatus({ error: ticket.error });
      const storage = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } }).storage;
      const { error } = await storage
        .from("school-ids")
        .uploadToSignedUrl(ticket.path, ticket.token, picked, { contentType: picked.type || "application/octet-stream" });
      if (error) return setStatus({ error: "The ID card didn't upload. Check your connection and try again." });
      upload = { school_id_path: ticket.path, school_id_name: picked.name };
    }

    setStatus({ busy: "Saving…" });
    const saved = await saveMyDetails({ ...checked.values, ...upload, current_grade_id: grade });
    if (saved.error) return setStatus({ error: saved.error });
    router.replace("/pending");
    router.refresh();
  }

  const busy = Boolean(status.busy);
  return (
    <form action={submit} className="mt-6 space-y-4">
      {TEXT_FIELDS.map((f) => (
        <label key={f.name} className="block">
          <span className="mb-1 block text-sm font-medium">{f.label}</span>
          {f.name === "student_email" && (
            <span className="mb-1 block text-sm text-slate-600">
              The student or the parent can log in with either email. The login code goes only to the email typed.
            </span>
          )}
          <input
            name={f.name}
            required={f.name !== "student_email"}
            maxLength={f.max}
            autoComplete={f.autoComplete}
            defaultValue={initial?.[f.name] ?? ""}
            disabled={busy}
            {...(f.name === "parent_mobile"
              ? { type: "tel", inputMode: "tel" as const, placeholder: "10-digit mobile number" }
              : f.name === "parent_email"
                ? { type: "email", inputMode: "email" as const, placeholder: "Required: we email the consent link here" }
                : f.name === "student_email"
                ? { type: "email", inputMode: "email" as const, placeholder: "Leave empty if the student has no email" }
                : { type: "text" })}
            className={field}
          />
        </label>
      ))}
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Current grade</span>
        <span className="mb-1 block text-sm text-slate-600">The student sees this grade&rsquo;s lessons. They can ask the school for other grades later.</span>
        <select name="current_grade_id" required defaultValue={gradeId ?? ""} disabled={busy} className={`${field} bg-white`}>
          <option value="" disabled>Choose the grade</option>
          {grades.map((g) => (
            <option key={g.id} value={g.id}>{g.name}{g.board ? ` (${g.board})` : ""}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Current school ID card (photo or PDF, up to 10 MB)</span>
        {idName && (
          <span className="mb-2 block text-sm text-slate-600">
            Uploaded: <span className="break-all font-medium text-slate-900">{idName}</span>. Choose a new file only to replace it.
          </span>
        )}
        <input
          name="school_id"
          type="file"
          accept={ID_ACCEPT}
          required={!idName}
          disabled={busy}
          className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-orange-50 file:px-4 file:py-2 file:font-semibold file:text-accent-dark"
        />
      </label>
      {status.error && <p role="alert" className="text-sm text-red-700">{status.error}</p>}
      <button
        disabled={busy}
        className="w-full rounded-full bg-orange-600 px-6 py-3 font-semibold text-white shadow-sm hover:bg-accent-dark disabled:opacity-60"
      >
        {status.busy ?? (editing ? "Save changes" : "Send for approval")}
      </button>
      {editing && (
        <button type="button" onClick={() => router.replace("/pending")} className="w-full text-sm text-brand hover:underline">
          Cancel
        </button>
      )}
    </form>
  );
}
