"use client";

import { useRef, useState, useTransition } from "react";
import { addMaterial } from "@/app/actions/staff";
import { createClient } from "@/lib/supabase/browser";

type SubjectOption = { slug: string; name: string; chapters: { slug: string; label: string }[] };

export type MaterialFormText = {
  subject: string;
  chapter: string;
  materialTitle: string;
  uploadFile: string;
  orPaste: string;
  showToStudents: string;
  addMaterial: string;
  saving: string;
  saved: string;
  errTitle: string;
  errEmpty: string;
  errFile: string;
  errFailed: string;
};

const MAX_BYTES = 20 * 1024 * 1024;

export function MaterialForm({ subjects, t }: { subjects: SubjectOption[]; t: MaterialFormText }) {
  const [subject, setSubject] = useState(subjects[0].slug);
  const [chapter, setChapter] = useState(subjects[0].chapters[0].slug);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const chapters = subjects.find((s) => s.slug === subject)?.chapters ?? [];

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    const text = String(form.get("text") ?? "").trim();
    const file = form.get("file") as File | null;
    const hasFile = file && file.size > 0;
    if (!title) return setMessage({ ok: false, text: t.errTitle });
    if (!hasFile && !text) return setMessage({ ok: false, text: t.errEmpty });
    if (hasFile && (file.size > MAX_BYTES || !/\.(pdf|txt)$/i.test(file.name))) {
      return setMessage({ ok: false, text: t.errFile });
    }
    setMessage(undefined);

    startTransition(async () => {
      let filePath: string | undefined;
      if (hasFile) {
        // Files go straight from the browser to storage, so large PDFs aren't limited by the server.
        const ext = file.name.toLowerCase().endsWith(".pdf") ? "pdf" : "txt";
        filePath = `${subject}/${chapter}/${crypto.randomUUID()}.${ext}`;
        const { error } = await createClient()
          .storage.from("materials")
          .upload(filePath, file, { contentType: ext === "pdf" ? "application/pdf" : "text/plain" });
        if (error) return setMessage({ ok: false, text: t.errFailed });
      }
      const result = await addMaterial({
        subject,
        chapter,
        title,
        text,
        filePath,
        fileName: hasFile ? file.name : undefined,
        showToStudents: form.get("show") === "on",
      });
      if (result.ok) {
        formRef.current?.reset();
        setMessage({ ok: true, text: t.saved });
      } else {
        setMessage({ ok: false, text: result.error === "title" ? t.errTitle : result.error === "empty" ? t.errEmpty : t.errFailed });
      }
    });
  };

  const field = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base focus:border-brand focus:outline-none";

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4">
      <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">{t.subject}</span>
          <select
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setChapter(subjects.find((s) => s.slug === e.target.value)!.chapters[0].slug);
            }}
            className={field}
          >
            {subjects.map((s) => (
              <option key={s.slug} value={s.slug}>{s.name}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">{t.chapter}</span>
          <select value={chapter} onChange={(e) => setChapter(e.target.value)} className={field}>
            {chapters.map((c) => (
              <option key={c.slug} value={c.slug}>{c.label}</option>
            ))}
          </select>
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-medium">{t.materialTitle}</span>
          <input name="title" maxLength={200} className={field} />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-medium">{t.uploadFile}</span>
          <input name="file" type="file" accept=".pdf,.txt,application/pdf,text/plain" className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-brand-light file:px-4 file:py-2 file:font-semibold file:text-brand-dark" />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-medium">{t.orPaste}</span>
          <textarea name="text" rows={5} className={field} />
        </label>
        <label className="flex items-center gap-2 sm:col-span-2">
          <input type="checkbox" name="show" defaultChecked className="size-5 accent-brand" />
          <span>{t.showToStudents}</span>
        </label>
      </fieldset>
      {message && (
        <p role="status" className={`rounded-xl p-3 text-sm ${message.ok ? "bg-brand-light text-brand-dark" : "bg-amber-50 text-amber-900"}`}>
          {message.text}
        </p>
      )}
      <button disabled={pending} className="rounded-full bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark disabled:opacity-60">
        {pending ? t.saving : t.addMaterial}
      </button>
    </form>
  );
}
