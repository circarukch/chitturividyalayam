"use client";

import { useMemo, useState } from "react";
import { prepareLessons } from "@/app/actions/tutors";
import { SubmitButton } from "./SubmitButton";
import { LANG_NAME_EN, LANGS, type Lang } from "@/lib/tutors";

export type PrepareChapter = {
  id: string;
  label: string;
  title: string;
  /** How many study material files are uploaded for this chapter. */
  files: number;
  /** True when the school wrote a teaching plan for this chapter. */
  plan: boolean;
  /** Languages this chapter's lesson is already written in. */
  ready: Lang[];
  /** Languages being written right now in a batch. */
  queued: Lang[];
  /** Languages the last batch couldn't write. */
  failed: Lang[];
  /** For each language with a ready lesson: how much of it is recorded, in each tutor's voice. */
  voices: Record<Lang, { name: string; recorded: number; parts: number }[]>;
};
export type PrepareGrade = { id: string; label: string; subjects: { id: string; name: string; chapters: PrepareChapter[] }[] };

type State = "ready" | "preparing" | "failed" | "none";
const stateOf = (c: PrepareChapter, l: Lang): State =>
  c.ready.includes(l) ? "ready" : c.queued.includes(l) ? "preparing" : c.failed.includes(l) ? "failed" : "none";

const PILL: Record<State, { text: string; cls: string }> = {
  ready: { text: "Ready", cls: "bg-green-100 text-green-800" },
  preparing: { text: "Being prepared", cls: "bg-amber-100 text-amber-900" },
  failed: { text: "Couldn't be written", cls: "bg-red-100 text-red-800" },
  none: { text: "Not prepared", cls: "bg-slate-100 text-slate-600" },
};

/**
 * Rough cost of one lesson written in a batch (half price), in US dollars. English needs fewer tokens than Telugu
 * or Hindi. Estimates, not measured: long study material costs more.
 */
const COST: Record<Lang, [number, number]> = { en: [0.1, 0.3], te: [0.2, 0.5], hi: [0.2, 0.5] };
const usd = (n: number) => `US$${n < 10 ? n.toFixed(2) : Math.round(n)}`;

/**
 * Every chapter's lesson, in every language, with its state; admins tick chapters and languages to prepare.
 * Nothing is ticked to start with.
 */
export function PrepareLessonsPicker({ grades, canRun }: { grades: PrepareGrade[]; canRun: boolean }) {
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
        const st = stateOf(c, l);
        if (st === "ready" || st === "preparing") skipped++;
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

  return (
    <form action={prepareLessons} className="mt-4 space-y-4">
      {grades.length > 1 && (
        <label className="block text-sm">
          <span className="mr-2 font-semibold">Grade</span>
          <select value={grade?.id} onChange={(e) => setGradeId(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-1.5">
            {grades.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="space-y-3">
        {grade?.subjects.map((s) => {
          const ids = s.chapters.map((c) => c.id);
          const count = ids.filter((id) => picked.has(id)).length;
          return (
            <details key={s.id} className="group rounded-xl border border-slate-200 bg-white">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2 p-3 [&::-webkit-details-marker]:hidden">
                <span className="mr-auto font-semibold">
                  <span aria-hidden className="mr-2 inline-block text-slate-400 transition group-open:rotate-90">›</span>
                  {s.name}
                  <span className="ml-2 text-sm font-normal text-slate-500">{s.chapters.length} chapters</span>
                </span>
                {LANGS.map((l) => {
                  const ready = s.chapters.filter((c) => stateOf(c, l) === "ready").length;
                  const preparing = s.chapters.filter((c) => stateOf(c, l) === "preparing").length;
                  return (
                    <span key={l} className="text-sm text-slate-600">
                      {LANG_NAME_EN[l]}{" "}
                      <span className={ready === s.chapters.length ? "font-semibold text-green-800" : "font-semibold"}>
                        {ready}/{s.chapters.length} ready
                      </span>
                      {preparing > 0 && <span className="text-amber-900"> ({preparing} being prepared)</span>}
                    </span>
                  );
                })}
              </summary>
              <div className="border-t border-slate-200">
                {canRun && (
                  <div className="flex flex-wrap items-center gap-2 px-3 pt-3 text-sm">
                    <button
                      type="button"
                      onClick={() => setMany(ids, true)}
                      className="rounded-full border border-slate-300 px-3 py-1 font-semibold hover:bg-slate-50"
                    >
                      Tick all
                    </button>
                    <button
                      type="button"
                      onClick={() => setMany(ids, false)}
                      className="rounded-full border border-slate-300 px-3 py-1 font-semibold hover:bg-slate-50"
                    >
                      Untick all
                    </button>
                    <span className="text-slate-500">{count} ticked</span>
                  </div>
                )}
                <table className="mt-2 w-full text-sm sm:table-fixed">
                  <thead className="sr-only sm:not-sr-only">
                    <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                      <th className="px-3 py-2 font-semibold">Chapter</th>
                      {LANGS.map((l) => (
                        <th key={l} className="px-2 py-2 font-semibold sm:w-44">
                          {LANG_NAME_EN[l]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {s.chapters.map((c) => (
                      <tr key={c.id} className="flex flex-wrap items-center gap-2 px-3 py-2 sm:table-row sm:p-0">
                        <td className="w-full sm:w-auto sm:px-3 sm:py-2">
                          <label className={`flex items-start gap-2 ${canRun ? "cursor-pointer" : ""}`}>
                            {canRun && (
                              <input
                                type="checkbox"
                                checked={picked.has(c.id)}
                                onChange={(e) => setPicked((p) => toggle(p, c.id, e.target.checked))}
                                className="mt-0.5 size-5 shrink-0"
                              />
                            )}
                            <span>
                              <span className="font-medium">{c.label}:</span> {c.title}
                              <span className={`block text-xs ${c.files || c.plan ? "text-slate-500" : "text-amber-900"}`}>
                                {[
                                  c.plan ? "Teaching plan written" : "",
                                  c.files ? `${c.files} study material file${c.files === 1 ? "" : "s"} uploaded` : "",
                                ]
                                  .filter(Boolean)
                                  .join(" · ") || "No study material uploaded: the tutor teaches from the NCERT chapter title"}
                              </span>
                            </span>
                          </label>
                        </td>
                        {LANGS.map((l) => {
                          const p = PILL[stateOf(c, l)];
                          return (
                            <td key={l} className="sm:px-2 sm:py-2">
                              <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${p.cls}`}>
                                <span className="sm:hidden">{LANG_NAME_EN[l]}: </span>
                                {p.text}
                              </span>
                              {stateOf(c, l) === "ready" &&
                                c.voices[l]?.map((v) => (
                                  <span
                                    key={v.name}
                                    className={`mt-1 block text-xs ${v.parts && v.recorded >= v.parts ? "text-green-800" : "text-slate-500"}`}
                                  >
                                    {v.name}:{" "}
                                    {v.parts && v.recorded >= v.parts
                                      ? "voice ready"
                                      : v.recorded
                                        ? `voice ${v.recorded} of ${v.parts} parts`
                                        : "no voice yet"}
                                  </span>
                                ))}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          );
        })}
      </div>

      {canRun && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h3 className="font-semibold">Prepare the chapters you ticked</h3>
          <fieldset className="mt-2">
            <legend className="text-sm">In these languages:</legend>
            <div className="mt-1 flex flex-wrap gap-x-5 gap-y-2">
              {LANGS.map((l) => (
                <label key={l} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="lang"
                    value={l}
                    checked={langs.has(l)}
                    onChange={(e) => setLangs((st) => toggle(st, l, e.target.checked))}
                    className="size-5"
                  />
                  {LANG_NAME_EN[l]}
                </label>
              ))}
            </div>
          </fieldset>

          {/* Ticked chapters in every grade are sent, not only the grade shown. */}
          {[...picked].map((id) => (
            <input key={id} type="hidden" name="chapter" value={id} />
          ))}

          <div role="status" className="mt-3 text-sm">
            {!langs.size || !picked.size ? (
              <p className="text-slate-600">Tick chapters above and at least one language to see what will be prepared and what it costs.</p>
            ) : toWrite.out.length ? (
              <>
                <p className="font-semibold">
                  {toWrite.out.length} lesson{toWrite.out.length === 1 ? "" : "s"} will be written. Estimated cost: {usd(low)} to {usd(high)}.
                </p>
                {toWrite.skipped > 0 && (
                  <p className="text-slate-600">{toWrite.skipped} already ready or being prepared, so they&apos;re skipped and cost nothing.</p>
                )}
                <p className="mt-1 text-xs text-slate-500">
                  My estimate at half price: about US$0.10 to 0.30 per English lesson and US$0.20 to 0.50 per Telugu or Hindi lesson, more for
                  long study material. Each lesson is paid for once.
                </p>
              </>
            ) : (
              <p>Everything you ticked is already ready or being prepared. Nothing to do.</p>
            )}
          </div>

          <SubmitButton
            disabled={!toWrite.out.length}
            className="mt-3 rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
            pendingText="Sending… (this can take a minute)"
            confirm={`Press again to spend about ${usd(low)} to ${usd(high)}`}
          >
            {toWrite.out.length ? `Prepare ${toWrite.out.length} lesson${toWrite.out.length === 1 ? "" : "s"}` : "Prepare lessons"}
          </SubmitButton>
        </div>
      )}
    </form>
  );
}
