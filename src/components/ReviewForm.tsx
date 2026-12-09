"use client";

import { useState, useTransition } from "react";
import { saveReview } from "@/app/actions/staff";

type Item = { index: number; max: number; awarded: number | null };

export function ReviewForm({
  attemptId,
  items,
  t,
}: {
  attemptId: string;
  items: Item[];
  t: { question: string; reviewMarks: string; reviewSaved: string; errFailed: string };
}) {
  const [marks, setMarks] = useState<Record<number, string>>(() =>
    Object.fromEntries(items.map((i) => [i.index, i.awarded === null ? "" : String(i.awarded)])),
  );
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();

  const save = () =>
    startTransition(async () => {
      const values = Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, Number(v || 0)]));
      const result = await saveReview(attemptId, values);
      setStatus(result.ok ? "saved" : "error");
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {items.map((i) => (
          <label key={i.index} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2">
            <span className="text-sm font-medium">{t.question} {i.index + 1}</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              max={i.max}
              step={0.5}
              value={marks[i.index]}
              onChange={(e) => {
                setStatus("idle");
                setMarks((m) => ({ ...m, [i.index]: e.target.value }));
              }}
              className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-right tabular-nums"
            />
            <span className="text-sm text-slate-500">/ {i.max}</span>
          </label>
        ))}
      </div>
      <button
        type="button"
        onClick={save}
        disabled={pending}
        className="rounded-full bg-brand px-5 py-2.5 font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {pending ? "…" : t.reviewMarks}
      </button>
      {status === "saved" && <p role="status" className="text-sm text-brand-dark">✓ {t.reviewSaved}</p>}
      {status === "error" && <p role="alert" className="text-sm text-red-700">{t.errFailed}</p>}
    </div>
  );
}
