"use client";

import { useRef, useState } from "react";
import { prepareChapter, undoNewChapter } from "@/app/actions/materials";
import { ACCEPT, checkFile, MAX_FILE_MB, sendFile } from "@/lib/send-material";

const field =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:bg-slate-100";

type ChapterOption = { id: string; label: string; part: number | null; number: number };
export type GradeOption = {
  id: string;
  label: string;
  subjects: { id: string; name: string; chapters: ChapterOption[] }[];
};

/** The number the next new chapter most likely has, and its book part. */
function nextChapter(chapters: ChapterOption[]) {
  const last = chapters.at(-1);
  return { part: last?.part ?? null, number: (last?.number ?? 0) + 1 };
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-3 flex items-center gap-2 font-semibold">
        <span className="grid size-7 place-items-center rounded-full bg-brand text-sm font-bold text-white">{n}</span>
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

/**
 * "Upload a chapter": pick the grade and subject, then either name a new chapter or pick one that
 * already exists, then attach the file. Everything happens in this one form.
 */
export function UploadMaterialForm({
  grades,
  defaultGrade,
  defaultSubject,
}: {
  grades: GradeOption[];
  defaultGrade?: string;
  defaultSubject?: string;
}) {
  const [gradeId, setGradeId] = useState(defaultGrade ?? grades[0]?.id ?? "");
  const subjects = grades.find((g) => g.id === gradeId)?.subjects ?? [];
  const [subjectId, setSubjectId] = useState(defaultSubject ?? subjects[0]?.id ?? "");
  const chapters = subjects.find((s) => s.id === subjectId)?.chapters ?? [];
  const [mode, setMode] = useState<"new" | "existing">("new");
  const isNew = mode === "new" || !chapters.length;
  const next = nextChapter(chapters);
  const [status, setStatus] = useState<{ busy?: boolean; error?: string; done?: string }>({});
  const form = useRef<HTMLFormElement>(null);

  function pickGrade(id: string) {
    setGradeId(id);
    setSubjectId(grades.find((g) => g.id === id)?.subjects[0]?.id ?? "");
    setStatus({});
  }

  async function upload(fd: FormData) {
    if (!subjectId) return setStatus({ error: "Pick a subject first." });
    const file = fd.get("file");
    // The file is checked first, so a chapter is never added for a file that can't be uploaded.
    const bad = checkFile(file);
    if (bad || !(file instanceof File)) return setStatus({ error: bad ?? "Choose the file to upload." });
    const str = (k: string) => String(fd.get(k) ?? "").trim();
    const newChapter = isNew
      ? { part: Number(str("part")) || null, number: Number(str("number")), title_en: str("title_en"), title_te: str("title_te") }
      : undefined;
    const existing = chapters.find((c) => c.id === str("chapter"));
    if (newChapter && !newChapter.title_en) return setStatus({ error: "Enter the chapter name." });
    if (!newChapter && !existing) return setStatus({ error: "Pick a chapter." });

    setStatus({ busy: true });
    const prepared = await prepareChapter({ gradeId, subjectId, chapterId: existing?.id, newChapter });
    if ("error" in prepared) return setStatus({ error: prepared.error });
    const chapterId = prepared.chapterId;

    // Without a title, the file is named after its chapter.
    const chapterName = newChapter?.title_en ?? existing?.label.split(": ").slice(1).join(": ") ?? "";
    const title = str("title") || chapterName || file.name;
    const sent = await sendFile({ gradeId, chapterId, file, title }).catch((e) => ({
      error: `The file didn't upload. Please try again. (Details: ${String(e)})`,
    }));
    if (sent.error) {
      // The upload failed: take back the chapter that was added for it, so nothing is half saved.
      if (newChapter) {
        const { undone } = await undoNewChapter(chapterId).catch(() => ({ undone: false }));
        return setStatus({
          error: undone
            ? `${sent.error} Nothing was saved, so you can try again.`
            : `${sent.error} The chapter was added without its file. Use "Upload a file" under the chapter to add it.`,
        });
      }
      return setStatus({ error: sent.error });
    }

    form.current?.reset();
    setMode("new");
    const where = newChapter ? `Chapter ${newChapter.number}: ${newChapter.title_en}` : existing!.label;
    const subjectName = subjects.find((s) => s.id === subjectId)?.name;
    setStatus({ done: `Uploaded "${title}" to ${subjectName}, ${where}.` });
  }

  return (
    <form ref={form} onSubmit={(e) => {
        // Handled here (not as a form action) so what was typed stays in the boxes if something goes wrong.
        e.preventDefault();
        void upload(new FormData(e.currentTarget));
      }} className="space-y-7 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <Step n={1} title="Grade and subject">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Grade</span>
            <select name="grade" value={gradeId} onChange={(e) => pickGrade(e.target.value)} className={field}>
              {grades.map((g) => (
                <option key={g.id} value={g.id}>{g.label}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Subject</span>
            {subjects.length ? (
              <select
                name="subject"
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setStatus({});
                }}
                className={field}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            ) : (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                This grade has no subjects yet. Add one under &quot;Add a subject&quot; below, then come back here.
              </p>
            )}
          </label>
        </div>
      </Step>

      {subjects.length > 0 && (
        <>
          <Step n={2} title="Chapter">
            <div className="mb-4 grid grid-cols-2 gap-2 sm:max-w-md" role="radiogroup" aria-label="New or existing chapter">
              {(
                [
                  ["new", "New chapter"],
                  ["existing", `Existing chapter${chapters.length ? ` (${chapters.length})` : ""}`],
                ] as const
              ).map(([m, label]) => {
                const on = m === "new" ? isNew : !isNew;
                const off = m === "existing" && !chapters.length;
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={off}
                    title={off ? "This subject has no chapters yet" : undefined}
                    onClick={() => setMode(m)}
                    className={`min-h-11 rounded-full px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      on ? "bg-brand text-white shadow" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {isNew ? (
              <div key={subjectId} className="grid gap-3 sm:grid-cols-6">
                <label className="block sm:col-span-1">
                  <span className="mb-1 block text-sm font-medium">Chapter no.</span>
                  <input name="number" type="number" min={0} max={999} required defaultValue={next.number} className={field} />
                </label>
                <label className="block sm:col-span-5">
                  <span className="mb-1 block text-sm font-medium">Chapter name</span>
                  <input name="title_en" required maxLength={200} placeholder="For example: The Wit that Won Hearts" className={field} />
                </label>
                <label className="block sm:col-span-4">
                  <span className="mb-1 block text-sm font-medium">Chapter name in Telugu (optional)</span>
                  <input name="title_te" lang="te" maxLength={200} className={field} />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-sm font-medium">Book part (optional)</span>
                  <input name="part" type="number" min={0} max={9} defaultValue={next.part ?? ""} placeholder="Only if the book has parts" className={field} />
                </label>
              </div>
            ) : (
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Add the file to</span>
                <select key={subjectId} name="chapter" required className={field}>
                  {chapters.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </label>
            )}
          </Step>

          <Step n={3} title="File">
            <div className="grid gap-3">
              <label className="block">
                <span className="mb-1 block text-sm font-medium">PDF, image, Word or PowerPoint, up to {MAX_FILE_MB} MB</span>
                <input
                  name="file"
                  type="file"
                  required
                  accept={ACCEPT}
                  className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-brand-light file:px-4 file:py-2 file:font-semibold file:text-brand-dark"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium">What students see as the file name (optional)</span>
                <input name="title" maxLength={200} placeholder="Leave blank to use the chapter name, or type e.g. Worksheet 1" className={field} />
              </label>
            </div>
          </Step>

          <div className="flex flex-wrap items-center gap-3">
            <button
              disabled={status.busy}
              className="rounded-full bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
            >
              {status.busy ? "Uploading…" : isNew ? "Add chapter and upload" : "Upload to this chapter"}
            </button>
            <p role="status" className={`text-sm ${status.error ? "text-red-700" : "text-green-700"}`}>
              {status.error ?? status.done}
            </p>
          </div>
        </>
      )}
    </form>
  );
}
