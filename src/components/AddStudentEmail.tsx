"use client";

import { useActionState, useState } from "react";
import { sendStudentEmailCode, verifyStudentEmailCode, type AddEmailState } from "@/app/actions/student-email";

const field = "w-full rounded-xl border border-slate-300 px-4 py-2.5 text-base focus:border-brand focus:outline-none";
const primary = "rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60";

/** On My profile: a student with no email of their own adds one, proving it with a code sent to it. */
export function AddStudentEmail() {
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState<string>();
  const [sent, sendAction, sending] = useActionState<AddEmailState, FormData>(sendStudentEmailCode, { step: "email" });
  // The code that was sent last, once the student went back (to change the email, or after too many wrong tries).
  const [dismissed, setDismissed] = useState<{ at?: number; error?: string }>({});

  if (added) {
    return <p role="status" className="text-green-700">Added. You can now log in with <strong className="break-all">{added}</strong> too.</p>;
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="rounded-full border border-slate-300 px-4 py-1.5 text-sm font-semibold hover:bg-slate-50">
        Add my email
      </button>
    );
  }
  if (sent.step === "code" && sent.sentAt !== dismissed.at && !sending) {
    return (
      <CodeStep
        key={sent.sentAt}
        email={sent.email ?? ""}
        onDone={setAdded}
        onBack={(error) => setDismissed({ at: sent.sentAt, error })}
      />
    );
  }

  const error = sent.step === "email" ? sent.error : dismissed.error;
  return (
    <form action={sendAction} className="w-full space-y-3 text-left font-normal">
      <p className="text-slate-700">Enter your own email. We send a code to it to check it is yours. After that you can log in with it.</p>
      <input
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        required
        maxLength={254}
        defaultValue={sent.email}
        aria-label="Your email"
        placeholder="you@example.com"
        className={field}
      />
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={sending} className={primary}>{sending ? "Sending code…" : "Send code"}</button>
        <button type="button" onClick={() => setOpen(false)} className="text-sm text-brand hover:underline">Cancel</button>
      </div>
    </form>
  );
}

function CodeStep({ email, onDone, onBack }: { email: string; onDone: (email: string) => void; onBack: (error?: string) => void }) {
  const [state, action, verifying] = useActionState<AddEmailState, FormData>(async (prev, fd) => {
    const next = await verifyStudentEmailCode(prev, fd);
    if (next.step === "done") onDone(next.email ?? email);
    else if (next.step === "email") onBack(next.error);
    return next;
  }, { step: "code" });
  return (
    <form action={action} className="w-full space-y-3 text-left font-normal">
      <p className="text-slate-700">
        We sent a 6-digit code to <strong className="break-all">{email}</strong>. Check the spam folder if it hasn&apos;t arrived.
      </p>
      <input
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]{6,7}"
        maxLength={7}
        required
        autoFocus
        aria-label="Code"
        className={`${field} text-center text-xl tracking-[0.4em] tabular-nums`}
      />
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={verifying} className={primary}>{verifying ? "Checking…" : "Verify and add"}</button>
        <button type="button" onClick={() => onBack()} className="text-sm text-brand hover:underline">
          Use a different email or send a new code
        </button>
      </div>
    </form>
  );
}
