"use client";

import { useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { saveMaterial, startUpload } from "@/app/actions/materials";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/config";

const field = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30";

type Option = { id: string; name: string; chapters: { id: string; label: string }[] };

export function UploadMaterialForm({ subjects, defaultSubject }: { subjects: Option[]; defaultSubject?: string }) {
  const [subject, setSubject] = useState(defaultSubject ?? subjects[0]?.id ?? "");
  const [status, setStatus] = useState<{ busy?: boolean; error?: string; done?: string }>({});
  const form = useRef<HTMLFormElement>(null);
  const chapters = subjects.find((s) => s.id === subject)?.chapters ?? [];

  async function upload(fd: FormData) {
    const file = fd.get("file");
    if (!(file instanceof File) || !file.size) return setStatus({ error: "Choose a file to upload." });
    const chapterId = String(fd.get("chapter") ?? "");
    if (!chapterId) return setStatus({ error: "Add a chapter to this subject first." });
    const title = String(fd.get("title") ?? "");
    const meta = { chapterId, fileName: file.name, size: file.size };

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
    form.current?.reset();
    setStatus({ done: `Uploaded "${title.trim() || file.name}".` });
  }

  return (
    <form ref={form} action={upload} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 sm:p-6">
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Subject</span>
        <select name="subject" value={subject} onChange={(e) => setSubject(e.target.value)} className={field}>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Chapter</span>
        <select key={subject} name="chapter" required className={field}>
          {chapters.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
      </label>
      <label className="block sm:col-span-2">
        <span className="mb-1 block text-sm font-medium">Title (optional)</span>
        <input name="title" maxLength={200} placeholder="For example: Chapter notes, Worksheet 1" className={field} />
      </label>
      <label className="block sm:col-span-2">
        <span className="mb-1 block text-sm font-medium">File (PDF, image, Word or PowerPoint, up to 50 MB)</span>
        <input
          name="file"
          type="file"
          required
          accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.ppt,.pptx,application/pdf,image/*"
          className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-brand-light file:px-4 file:py-2 file:font-semibold file:text-brand-dark"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button disabled={status.busy} className="rounded-full bg-brand px-6 py-2.5 font-semibold text-white hover:bg-brand-dark disabled:opacity-60">
          {status.busy ? "Uploading…" : "Upload"}
        </button>
        <p role="status" className={`text-sm ${status.error ? "text-red-700" : "text-green-700"}`}>
          {status.error ?? status.done}
        </p>
      </div>
    </form>
  );
}
