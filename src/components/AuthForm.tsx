"use client";

import { useActionState, useState } from "react";
import { sendCode, verifyCode, type AuthState } from "@/app/actions/auth";

const field =
  "w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-brand focus:outline-none";
const primary =
  "w-full rounded-full bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark disabled:opacity-60";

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
      <div className="mb-6 grid grid-cols-2 rounded-full bg-slate-100 p-1" role="tablist" aria-label="Sign up or log in">
        {(["signup", "login"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`min-h-10 rounded-full text-sm font-semibold transition ${
              mode === m ? "bg-white text-brand-dark shadow" : "text-slate-600"
            }`}
          >
            {m === "signup" ? "Sign up" : "Log in"}
          </button>
        ))}
      </div>
      <h2 className="text-2xl font-bold">{mode === "signup" ? "Create your account" : "Welcome back"}</h2>
      <p className="mt-2 text-slate-600">
        {mode === "signup"
          ? "Enter your email and we'll send you a sign-in email. An admin then approves your account."
          : "Enter your email and we'll send you a sign-in email."}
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
        {sent.error && sent.mode === mode && (
          <p role="alert" className="text-sm text-red-700">{sent.error}</p>
        )}
        <button disabled={sending} className={primary}>
          {sending ? "Sending…" : "Send sign-in email"}
        </button>
      </form>
    </div>
  );
}

function CodeStep({ sent, onBack }: { sent: AuthState; onBack: () => void }) {
  const [state, verifyAction, verifying] = useActionState(verifyCode, {});
  return (
    <div>
      <h2 className="text-2xl font-bold">Check your email</h2>
      <p className="mt-2 text-slate-600">
        We sent an email to <span className="font-semibold break-all text-slate-900">{sent.email}</span>.
      </p>
      <p className="mt-2 text-slate-600">
        Tap the link in it on this device. If the email shows a code instead, enter it below. Check your
        spam folder if it hasn&apos;t arrived.
      </p>
      <form action={verifyAction} className="mt-6 space-y-4">
        <input type="hidden" name="email" value={sent.email} />
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Code (if your email has one)</span>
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
        <button disabled={verifying} className={primary}>
          {verifying ? "Checking…" : sent.mode === "signup" ? "Verify and sign up" : "Verify and log in"}
        </button>
      </form>
      <button type="button" onClick={onBack} className="mt-4 w-full text-sm text-brand hover:underline">
        Use a different email or send a new email
      </button>
    </div>
  );
}
