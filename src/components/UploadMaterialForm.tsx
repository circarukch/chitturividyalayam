"use client";

import { useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { saveMaterial, startUpload } from "@/app/actions/materials";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/config";

const field = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:bg-slate-100";

export type GradeOption = {
  id: string;
  label: string;
  subjects: { id: string; name: string; chapters: { id: string; label: string }[] }[];
};

/** Upload a file to one chapter. The grade is picked first, then a subject of that grade, then its chapter. */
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
  const [status, setStatus] = useState<{ busy?: boolean; error?: string; done?: string }>({});
  const form = useRef<HTMLFormElement>(null);

  function pickGrade(id: string) {
    setGradeId(id);
    setSubjectId(grades.find((g) => g.id === id)?.subjects[0]?.id ?? "");
  }

  async function upload(fd: FormData) {
    const file = fd.get("file");
    if (!gradeId) return setStatus({ error: "Choose a grade first." });
    if (!subjectId) return setStatus({ error: "Add a subject to this grade first." });
    const chapterId = String(fd.get("chapter") ?? "");
    if (!chapterId) return setStatus({ error: "Add a chapter to this subject first." });
    if (!(file instanceof File) || !file.size) return setStatus({ error: "Choose a file to upload." });
    const title = String(fd.get("title") ?? "");
    const meta = { gradeId, chapterId, fileName: file.name, size: file.size };

    setStatus({ busy: true });
    const ticket = await startUpload(meta);
    if ("error" in ticket) return setStatus({ error: ticket.error });

    const storage = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } }).storage;
    const { error } = await storage
      .from("materials")
      .uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type || "application/octet-stream" });
    if (error) return setStatus({ error: "The file didn't upload. Check your connection and try again." });

    const saved = await saveMaterial({ ...meta, title, path: ticket.path });
    if (saved.error) return setStatus({ error: saved.error });
    // Keep grade, subject and chapter so the next file for the same chapter is quick to add.
    const keep = chapterId;
    form.current?.reset();
    const chapterSelect = form.current?.elements.namedItem("chapter");
    if (chapterSelect instanceof HTMLSelectElement) chapterSelect.value = keep;
    setStatus({ done: `Uploaded "${title.trim() || file.name}".` });
  }

  const step = (n: number) => (
    <span className="mr-2 inline-grid size-6 place-items-center rounded-full bg-brand text-xs font-bold text-white">{n}</span>
  );

  return (
    <form ref={form} action={upload} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3 sm:p-6">
      <label className="block">
        <span className="mb-1 flex items-center text-sm font-medium">{step(1)}Grade</span>
        <select name="grade" required value={gradeId} onChange={(e) => pickGrade(e.target.value)} className={field}>
          {grades.map((g) => (
            <option key={g.id} value={g.id}>{g.label}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 flex items-center text-sm font-medium">{step(2)}Subject</span>
        <select
          name="subject"
          required
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
          disabled={!subjects.length}
          className={field}
        >
          {!subjects.length && <option value="">No subjects in this grade yet</option>}
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 flex items-center text-sm font-medium">{step(3)}Chapter</span>
        <select key={subjectId} name="chapter" required disabled={!chapters.length} className={field}>
          {!chapters.length && <option value="">No chapters in this subject yet</option>}
          {chapters.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
      </label>
      <label className="block sm:col-span-3">
        <span className="mb-1 block text-sm font-medium">Title (optional)</span>
        <input name="title" maxLength={200} placeholder="For example: Chapter notes, Worksheet 1" className={field} />
      </label>
      <label className="block sm:col-span-3">
        <span className="mb-1 block text-sm font-medium">File (PDF, image, Word or PowerPoint, up to 50 MB)</span>
        <input
          name="file"
          type="file"
          required
          accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.ppt,.pptx,application/pdf,image/*"
          className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-brand-light file:px-4 file:py-2 file:font-semibold file:text-brand-dark"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        <button
          disabled={status.busy || !chapters.length}
          className="rounded-full bg-brand px-6 py-2.5 font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {status.busy ? "Uploading…" : "Upload"}
        </button>
        <p role="status" className={`text-sm ${status.error ? "text-red-700" : "text-green-700"}`}>
          {status.error ?? status.done}
        </p>
      </div>
    </form>
  );
}
