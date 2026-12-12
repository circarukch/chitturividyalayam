"use client";

import { useMemo, useState } from "react";
import { prepareLessons } from "@/app/actions/tutors";
import { SubmitButton } from "./SubmitButton";
import { LANG_NAME_EN, LANGS, type Lang } from "@/lib/tutors";

export type PrepareChapter = {
  id: string;
  label: string;
  title: string;
  /** Languages this chapter's lesson is already written in. */
  ready: Lang[];
  /** Languages already being written in a batch. */
  queued: Lang[];
};
export type PrepareGrade = { id: string; label: string; subjects: { id: string; name: string; chapters: PrepareChapter[] }[] };

/**
 * Rough cost of one lesson written in a batch (half price), in US dollars. English needs fewer tokens than Telugu
 * or Hindi. Estimates, not measured: long study material costs more.
 */
const COST: Record<Lang, [number, number]> = { en: [0.1, 0.3], te: [0.2, 0.5], hi: [0.2, 0.5] };
const usd = (n: number) => `US$${n < 10 ? n.toFixed(2) : Math.round(n)}`;

/** Admins pick exactly which chapters and languages to prepare. Nothing is ticked to start with. */
export function PrepareLessonsPicker({ grades }: { grades: PrepareGrade[] }) {
  const [langs, setLangs] = useState<Set<Lang>>(new Set());
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [gradeId, setGradeId] = useState(grades[0]?.id ?? "");
  const grade = grades.find((g) => g.id === gradeId) ?? grades[0];

  const allChapters = useMemo(() => grades.flatMap((g) => g.subjects.flatMap((s) => s.chapters)), [grades]);
  const toWrite = useMemo(() => {
    const out: { chapter: string; lang: Lang }[] = [];
    let skipped = 0;
    for (const c of allChapters) {
      if (!picked.has(c.id)) continue;
      for (const l of langs) {
        if (c.ready.includes(l) || c.queued.includes(l)) skipped++;
        else out.push({ chapter: c.id, lang: l });
      }
    }
    return { out, skipped };
  }, [allChapters, picked, langs]);
  const low = toWrite.out.reduce((n, x) => n + COST[x.lang][0], 0);
  const high = toWrite.out.reduce((n, x) => n + COST[x.lang][1], 0);

  const toggle = <T,>(set: Set<T>, value: T, on: boolean) => {
    const next = new Set(set);
    if (on) next.add(value);
    else next.delete(value);
    return next;
  };
  const setMany = (ids: string[], on: boolean) =>
    setPicked((p) => {
      const next = new Set(p);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });

  const doneIn = (c: PrepareChapter) =>
    [
      c.ready.length ? `ready in ${c.ready.map((l) => LANG_NAME_EN[l]).join(", ")}` : "",
      c.queued.length ? `being written in ${c.queued.map((l) => LANG_NAME_EN[l]).join(", ")}` : "",
    ]
      .filter(Boolean)
      .join("; ");

  return (
    <form action={prepareLessons} className="mt-4 space-y-4">
      <fieldset>
        <legend className="text-sm font-semibold">1. Languages</legend>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
          {LANGS.map((l) => (
            <label key={l} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="lang"
                value={l}
                checked={langs.has(l)}
                onChange={(e) => setLangs((s) => toggle(s, l, e.target.checked))}
                className="size-5"
              />
              {LANG_NAME_EN[l]}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold">2. Chapters</legend>
        {grades.length > 1 && (
          <label className="mt-2 block text-sm">
            <span className="mr-2">Grade</span>
            <select value={grade?.id} onChange={(e) => setGradeId(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-1.5">
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="mt-2 space-y-2">
          {grade?.subjects.map((s) => {
            const ids = s.chapters.map((c) => c.id);
            const count = ids.filter((id) => picked.has(id)).length;
            return (
              <details key={s.id} className="rounded-xl border border-slate-200 bg-white">
                <summary className="flex cursor-pointer flex-wrap items-center gap-2 p-3">
                  <span className="mr-auto font-medium">{s.name}</span>
                  <span className="text-sm text-slate-600">
                    {count} of {ids.length} chapters ticked
                  </span>
                </summary>
                <div className="border-t border-slate-200 p-3">
                  <div className="mb-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setMany(ids, true)}
                      className="rounded-full border border-slate-300 px-3 py-1 text-sm font-semibold hover:bg-slate-50"
                    >
                      Tick all
                    </button>
                    <button
                      type="button"
                      onClick={() => setMany(ids, false)}
                      className="rounded-full border border-slate-300 px-3 py-1 text-sm font-semibold hover:bg-slate-50"
                    >
                      Untick all
                    </button>
                  </div>
                  <ul className="space-y-1">
                    {s.chapters.map((c) => (
                      <li key={c.id}>
                        <label className="flex items-start gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={picked.has(c.id)}
                            onChange={(e) => setPicked((p) => toggle(p, c.id, e.target.checked))}
                            className="mt-0.5 size-5 shrink-0"
                          />
                          <span>
                            <span className="font-medium">{c.label}:</span> {c.title}
                            {doneIn(c) && <span className="block text-xs text-slate-500">{doneIn(c)}</span>}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
            );
          })}
        </div>
      </fieldset>

      {/* Ticked chapters in every grade are sent, not only the grade shown. */}
      {[...picked].map((id) => (
        <input key={id} type="hidden" name="chapter" value={id} />
      ))}

      <div role="status" className="rounded-xl bg-slate-50 p-3 text-sm">
        {!langs.size || !picked.size ? (
          <p>Tick at least one language and one chapter to see what will be prepared.</p>
        ) : toWrite.out.length ? (
          <>
            <p className="font-semibold">
              {toWrite.out.length} lesson{toWrite.out.length === 1 ? "" : "s"} will be written. Estimated cost: {usd(low)} to {usd(high)}.
            </p>
            {toWrite.skipped > 0 && (
              <p className="text-slate-600">
                {toWrite.skipped} already written or being written, so they&apos;re skipped and cost nothing.
              </p>
            )}
            <p className="mt-1 text-xs text-slate-500">
              My estimate at half price: about US$0.10 to 0.30 per English lesson and US$0.20 to 0.50 per Telugu or Hindi lesson, more for long
              study material. Each lesson is paid for once.
            </p>
          </>
        ) : (
          <p>Everything you ticked is already written or being written. Nothing to prepare.</p>
        )}
      </div>

      <SubmitButton
        disabled={!toWrite.out.length}
        className="rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
        pendingText="Sending… (this can take a minute)"
        confirm={`Press again to spend about ${usd(low)} to ${usd(high)}`}
      >
        {toWrite.out.length ? `Prepare ${toWrite.out.length} lesson${toWrite.out.length === 1 ? "" : "s"}` : "Prepare lessons"}
      </SubmitButton>
    </form>
  );
}
