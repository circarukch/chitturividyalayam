"use client";

import { useActionState } from "react";
import { adminEditDetails, type AdminEditState } from "@/app/actions/details";
import { TEXT_FIELDS, type DetailsInput } from "@/lib/student-details";
import { ghostBtn, input, primaryBtn } from "./admin-ui";

/** Lets an admin fix a typing mistake in a student's details. */
export function AdminDetailsEditor({
  id,
  values,
  grades,
  gradeId,
}: {
  id: string;
  values: Partial<DetailsInput>;
  grades: { id: string; name: string }[];
  gradeId: string | null;
}) {
  const [state, action, saving] = useActionState<AdminEditState, FormData>(adminEditDetails, {});
  return (
    <details className="group">
      <summary className={`${ghostBtn} w-fit`}>Edit details</summary>
      <form action={action} className="mt-3 grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-2">
        <input type="hidden" name="id" value={id} />
        {TEXT_FIELDS.map((f) => (
          <label key={f.name} className="block">
            <span className="mb-1 block text-sm font-medium">{f.label}</span>
            <input
              name={f.name}
              required={f.name !== "student_email"}
              maxLength={f.max}
              type={f.name === "parent_mobile" ? "tel" : f.name.endsWith("_email") ? "email" : "text"}
              defaultValue={values[f.name] ?? ""}
              className={input}
            />
          </label>
        ))}
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Current grade</span>
          <select name="current_grade_id" defaultValue={gradeId ?? ""} className={input}>
            <option value="">Not chosen yet</option>
            {grades.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button disabled={saving} className={`${primaryBtn} disabled:opacity-60`}>
            {saving ? "Saving…" : "Save changes"}
          </button>
          {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
          {state.saved && !state.error && <p role="status" className="text-sm text-green-700">Saved.</p>}
        </div>
      </form>
    </details>
  );
}
