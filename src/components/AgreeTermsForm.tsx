"use client";

import { useActionState } from "react";
import { agreeToTerms, type AgreeState } from "@/app/actions/auth";
import { TermsTick } from "./AuthForm";

export function AgreeTermsForm() {
  const [state, action, saving] = useActionState(agreeToTerms, {} as AgreeState);
  return (
    <form action={action} className="mt-6 space-y-4">
      <TermsTick />
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <button
        disabled={saving}
        className="w-full rounded-full bg-brand px-6 py-3 font-semibold text-white shadow-sm hover:bg-brand-dark disabled:opacity-60"
      >
        {saving ? "Saving…" : "Agree and continue"}
      </button>
    </form>
  );
}
