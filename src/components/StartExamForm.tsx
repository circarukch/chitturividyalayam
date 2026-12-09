"use client";

import { useActionState, useState } from "react";
import { startExam } from "@/app/actions/exam";

type Option = { value: string; label: string; desc: string };

export function StartExamForm({
  subject,
  chapter,
  options,
  t,
}: {
  subject: string;
  chapter: string;
  options: Option[];
  t: { chooseFormat: string; startTest: string; preparingTest: string; errors: Record<string, string> };
}) {
  const [state, action, pending] = useActionState(startExam, {});
  const [format, setFormat] = useState(options[0].value);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="subject" value={subject} />
      <input type="hidden" name="chapter" value={chapter} />
      <fieldset disabled={pending}>
        <legend className="mb-3 font-semibold">{t.chooseFormat}</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {options.map((o) => (
            <label
              key={o.value}
              className={`flex cursor-pointer flex-col rounded-2xl border-2 bg-white p-4 transition ${
                format === o.value ? "border-brand shadow-md" : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <input
                type="radio"
                name="format"
                value={o.value}
                checked={format === o.value}
                onChange={() => setFormat(o.value)}
                className="sr-only"
              />
              <span className="font-semibold">{o.label}</span>
              <span className="mt-1 text-sm text-slate-600">{o.desc}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {state.error && (
        <p role="alert" className="rounded-xl bg-amber-50 p-3 text-amber-900">
          {t.errors[state.error] ?? t.errors.failed}
        </p>
      )}
      <button
        disabled={pending}
        className="w-full rounded-full bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark disabled:opacity-70 sm:w-auto"
      >
        {pending ? "…" : t.startTest}
      </button>
      {pending && (
        <p className="flex items-center gap-3 text-slate-600" role="status">
          <span className="size-5 animate-spin rounded-full border-2 border-brand border-t-transparent" aria-hidden />
          {t.preparingTest}
        </p>
      )}
    </form>
  );
}
