"use client";

import { useActionState } from "react";
import type { AuthState } from "@/app/actions/auth";

type Field = { name: string; label: string; type: string; autoComplete: string; required?: boolean };

export function AuthForm({
  action,
  fields,
  submitLabel,
  next,
  checkEmailText,
}: {
  action: (prev: AuthState, formData: FormData) => Promise<AuthState>;
  fields: Field[];
  submitLabel: string;
  next?: string;
  checkEmailText?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  if (state.message === "check-email") {
    return <p role="status" className="rounded-xl bg-brand-light p-4 text-brand-dark">{checkEmailText}</p>;
  }

  return (
    <form action={formAction} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {fields.map((f) => (
        <label key={f.name} className="block">
          <span className="mb-1 block text-sm font-medium">{f.label}</span>
          <input
            name={f.name}
            type={f.type}
            autoComplete={f.autoComplete}
            required={f.required ?? true}
            minLength={f.type === "password" ? 8 : undefined}
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base focus:border-brand focus:outline-none"
          />
        </label>
      ))}
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <button
        disabled={pending}
        className="w-full rounded-full bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {pending ? "…" : submitLabel}
      </button>
    </form>
  );
}
