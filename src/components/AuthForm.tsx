"use client";

import { useActionState, useState } from "react";
import { sendCode, verifyCode, type AuthState } from "@/app/actions/auth";

const field =
  "w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-brand focus:outline-none";
const button = "w-full rounded-full px-6 py-3 font-semibold text-white shadow-sm disabled:opacity-60";

/** Sign up is orange and Log in is blue everywhere, so the two are easy to tell apart. */
const MODES = {
  signup: {
    label: "Sign up",
    tab: "bg-orange-50 text-accent-dark ring-1 ring-orange-200 hover:bg-orange-100",
    active: "bg-orange-600 text-white shadow-md ring-2 ring-orange-600",
    primary: `${button} bg-orange-600 hover:bg-accent-dark`,
  },
  login: {
    label: "Log in",
    tab: "bg-blue-50 text-brand ring-1 ring-blue-200 hover:bg-blue-100",
    active: "bg-brand text-white shadow-md ring-2 ring-brand",
    primary: `${button} bg-brand hover:bg-brand-dark`,
  },
} as const;

export function AuthForm() {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [sent, sendAction, sending] = useActionState(sendCode, { step: "email", mode: "signup" } as AuthState);
  // The code that was sent last, if the student chose to go back and change their email.
  const [dismissed, setDismissed] = useState<number>();

  if (sent.step === "code" && sent.sentAt !== dismissed && !sending) {
    return <CodeStep key={sent.sentAt} sent={sent} onBack={() => setDismissed(sent.sentAt)} />;
  }

  return (
    <div>
      <div className="mb-6 grid grid-cols-2 gap-3" role="tablist" aria-label="Sign up or log in">
        {(["signup", "login"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-full text-base font-semibold transition ${
              mode === m ? MODES[m].active : MODES[m].tab
            }`}
          >
            {MODES[m].label}
          </button>
        ))}
      </div>
      <h2 className="text-2xl font-bold">{mode === "signup" ? "Create your account" : "Welcome back"}</h2>
      <p className="mt-2 text-slate-600">
        {mode === "signup"
          ? "Enter the student's email, or a parent's email if the student doesn't have one. We'll send a 6-digit code to confirm it. Next, you fill in student, parent and school details, and an admin approves your account."
          : "Enter the student's email or the parent's email. We send the 6-digit code only to the email you type."}
      </p>
      <form action={sendAction} className="mt-6 space-y-4">
        <input type="hidden" name="mode" value={mode} />
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Email address</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            defaultValue={sent.email}
            className={field}
          />
        </label>
        {mode === "signup" && <TermsTick />}
        {sent.error && sent.mode === mode && (
          <p role="alert" className="text-sm text-red-700">{sent.error}</p>
        )}
        <button disabled={sending} className={MODES[mode].primary}>
          {sending ? "Sending code…" : "Send code"}
        </button>
      </form>
    </div>
  );
}

function CodeStep({ sent, onBack }: { sent: AuthState; onBack: () => void }) {
  const [state, verifyAction, verifying] = useActionState(verifyCode, {});
  return (
    <div>
      {sent.notice && (
        <p role="status" className="mb-4 rounded-xl bg-brand-light p-3 text-sm text-brand-dark">{sent.notice}</p>
      )}
      <h2 className="text-2xl font-bold">Check your email</h2>
      <p className="mt-2 text-slate-600">
        We sent a code to <span className="font-semibold break-all text-slate-900">{sent.email}</span>.
      </p>
      <p className="mt-2 text-slate-600">
        Enter the code from it below. Check your spam folder if it hasn&apos;t arrived.
      </p>
      <form action={verifyAction} className="mt-6 space-y-4">
        <input type="hidden" name="email" value={sent.email} />
        <input type="hidden" name="mode" value={sent.mode} />
        {sent.agreed && <input type="hidden" name="terms" value="yes" />}
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Code</span>
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,9}"
            maxLength={9}
            required
            autoFocus
            className={`${field} text-center text-2xl tracking-[0.4em] tabular-nums`}
          />
        </label>
        {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        <button disabled={verifying} className={MODES[sent.mode].primary}>
          {verifying ? "Checking…" : sent.mode === "signup" ? "Verify and sign up" : "Verify and log in"}
        </button>
      </form>
      <button type="button" onClick={onBack} className="mt-4 w-full text-sm text-brand hover:underline">
        Use a different email or send a new code
      </button>
    </div>
  );
}

/** Required "I agree" tick box with a link to the full terms (opens in a new tab). */
export function TermsTick() {
  return (
    <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
      <input type="checkbox" name="terms" value="yes" required className="mt-0.5 size-5 shrink-0 accent-[var(--color-brand)]" />
      <span>
        I have read and agree to the{" "}
        <a href="/terms" target="_blank" rel="noopener" className="font-semibold text-brand underline">
          Terms and Conditions
        </a>
        .
      </span>
    </label>
  );
}
