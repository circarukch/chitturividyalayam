"use client";

import { useActionState } from "react";
import { sendConsentEmail } from "@/app/actions/consent";
import type { SendResult } from "@/lib/consent";

/** The student emails the consent link to their parent, or fixes the parent's email and sends it again. */
export function ConsentEmailForm({ email, sentAt }: { email: string | null; sentAt: string | null }) {
  const [state, action, sending] = useActionState<SendResult, FormData>(sendConsentEmail, {});
  const sentTo = state.sentTo ?? (sentAt ? email : null);
  return (
    <form action={action} className="mt-3 space-y-2">
      {sentTo && !state.error && (
        <p role="status" className="rounded-xl bg-white/70 px-3 py-2 text-sm text-slate-800">
          📧 We emailed the consent link to <strong className="break-all">{sentTo}</strong>
          {state.sentTo ? " just now" : sentAt ? ` on ${new Date(sentAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}` : ""}.
          Ask your parent to check their inbox (and spam folder).
        </p>
      )}
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Parent&apos;s email</span>
        <span className="flex flex-col gap-2 sm:flex-row">
          <input
            name="parent_email"
            type="email"
            inputMode="email"
            required
            maxLength={254}
            defaultValue={email ?? ""}
            placeholder="parent@example.com"
            disabled={sending}
            className="min-h-11 w-full rounded-full border border-slate-300 bg-white px-4 text-base focus:border-brand focus:outline-none"
          />
          <button
            disabled={sending}
            className="min-h-11 shrink-0 rounded-full bg-orange-600 px-5 font-semibold text-white hover:bg-accent-dark disabled:opacity-60"
          >
            {sending ? "Sending…" : sentTo ? "Send again" : "Send consent email"}
          </button>
        </span>
      </label>
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
    </form>
  );
}
