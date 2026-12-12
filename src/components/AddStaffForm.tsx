"use client";

import { useActionState } from "react";
import { addStaff, type AddStaffState } from "@/app/actions/staff";
import { ROLE_HINTS, ROLE_LABELS, STAFF_ROLES } from "@/lib/staff";
import { Field, input, primaryBtn } from "./admin-ui";
import { SubmitButton } from "./SubmitButton";

export function AddStaffForm() {
  const [state, action] = useActionState<AddStaffState, FormData>(addStaff, {});
  return (
    // A fresh form after each person is added, so the next one starts empty.
    <form key={state.sentAt} action={action} className="mt-4 grid gap-4 sm:grid-cols-2">
      <Field label="Full name">
        <input name="name" required minLength={2} maxLength={100} autoComplete="off" className={input} />
      </Field>
      <Field label="Email (they log in with this)">
        <input name="email" type="email" required autoComplete="off" inputMode="email" className={input} />
      </Field>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1 text-sm font-medium">Role</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {STAFF_ROLES.map((r, i) => (
            <label
              key={r}
              className="flex cursor-pointer gap-3 rounded-xl border border-slate-300 bg-white p-3 has-[:checked]:border-brand has-[:checked]:ring-2 has-[:checked]:ring-brand/30"
            >
              <input type="radio" name="role" value={r} defaultChecked={i === 0} className="mt-1 accent-brand" />
              <span>
                <span className="block text-sm font-semibold">{ROLE_LABELS[r]}</span>
                <span className="block text-xs text-slate-500">{ROLE_HINTS[r]}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {state.error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 sm:col-span-2">
          {state.error}
        </p>
      )}
      {state.done && (
        <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800 sm:col-span-2">
          {state.done}
        </p>
      )}
      <div className="sm:col-span-2">
        <SubmitButton pendingText="Adding…" className={primaryBtn}>
          Add person
        </SubmitButton>
      </div>
    </form>
  );
}
