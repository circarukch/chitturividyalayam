"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { submitExam } from "@/app/actions/exam";
import type { StudentQuestion } from "@/lib/ai/exam";
import { Markdown } from "./Markdown";

type Answers = Record<string, string | number>;

export type ExamFormText = {
  question: string;
  marks: string;
  mark: string;
  yourAnswer: string;
  submitTest: string;
  confirmSubmit: string;
  unanswered: string;
  savedLocally: string;
  errTestFailed: string;
};

const noopSubscribe = () => () => {};

/** Saved answers live in this device's storage, so render the form only in the browser. */
export function ExamForm(props: Parameters<typeof ExamFormInner>[0]) {
  const inBrowser = useSyncExternalStore(noopSubscribe, () => true, () => false);
  return inBrowser ? <ExamFormInner {...props} /> : null;
}

function ExamFormInner({
  attemptId,
  questions,
  lang,
  t,
}: {
  attemptId: string;
  questions: StudentQuestion[];
  lang: string;
  t: ExamFormText;
}) {
  const storageKey = `exam:${attemptId}`;
  const [answers, setAnswers] = useState<Answers>(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? "{}") as Answers;
    } catch {
      return {};
    }
  });
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(answers));
  }, [answers, storageKey]);

  const set = (i: number, value: string | number) => {
    setConfirming(false);
    setAnswers((a) => ({ ...a, [i]: value }));
  };

  const unanswered = questions.filter((_, i) => answers[i] === undefined || answers[i] === "").length;

  const onSubmit = () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setError(false);
    startTransition(async () => {
      // On success the server redirects to the "submitted" page, so this only returns on an error.
      localStorage.removeItem(storageKey);
      const result = await submitExam(attemptId, answers);
      if (result?.error) {
        localStorage.setItem(storageKey, JSON.stringify(answers));
        setError(true);
      }
    });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">💾 {t.savedLocally}</p>
      <ol className="space-y-4">
        {questions.map((q, i) => (
          <li key={i} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-2 flex items-baseline justify-between gap-3 text-sm text-slate-500">
              <span className="font-semibold text-brand-dark">
                {t.question} {i + 1}
              </span>
              <span>
                {q.marks} {q.marks === 1 ? t.mark : t.marks}
              </span>
            </div>
            <Markdown>{q.question}</Markdown>
            {q.type === "mcq" ? (
              <fieldset className="mt-3 grid gap-2">
                <legend className="sr-only">{t.yourAnswer}</legend>
                {q.options.map((opt, j) => (
                  <label
                    key={j}
                    className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-2 ${
                      answers[i] === j ? "border-brand bg-brand-light/40" : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`q${i}`}
                      checked={answers[i] === j}
                      onChange={() => set(i, j)}
                      className="size-5 accent-brand"
                    />
                    <span className="font-semibold text-slate-500">{String.fromCharCode(65 + j)}.</span>
                    <span className="flex-1 [&_.prose-lesson]:text-base [&_p]:my-0">
                      <Markdown>{opt}</Markdown>
                    </span>
                  </label>
                ))}
              </fieldset>
            ) : (
              <label className="mt-3 block">
                <span className="sr-only">{t.yourAnswer}</span>
                <textarea
                  value={typeof answers[i] === "string" ? (answers[i] as string) : ""}
                  onChange={(e) => set(i, e.target.value)}
                  rows={q.type === "long" ? 8 : 4}
                  maxLength={5000}
                  lang={lang}
                  placeholder={t.yourAnswer}
                  className="w-full rounded-xl border border-slate-300 p-3 text-base focus:border-brand focus:outline-none"
                />
              </label>
            )}
          </li>
        ))}
      </ol>

      <div className="sticky bottom-0 -mx-4 border-t border-slate-200 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        {unanswered > 0 && (
          <p className="mb-2 text-sm text-amber-700">
            {unanswered} {t.unanswered}
          </p>
        )}
        {confirming && !pending && <p className="mb-2 text-sm font-medium">{t.confirmSubmit}</p>}
        {error && (
          <p role="alert" className="mb-2 text-sm text-red-700">
            {t.errTestFailed}
          </p>
        )}
        <button
          type="button"
          onClick={onSubmit}
          disabled={pending}
          className={`w-full rounded-full px-6 py-3 font-semibold text-white disabled:opacity-60 sm:w-auto ${
            confirming ? "bg-accent text-slate-900" : "bg-brand hover:bg-brand-dark"
          }`}
        >
          {pending ? "…" : t.submitTest}
        </button>
      </div>
    </div>
  );
}
