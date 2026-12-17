"use client";

import { useRef, useState } from "react";
import { ACCEPT, checkFile, MAX_FILE_MB, sendFile } from "@/lib/send-material";

const field =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30";

/** "Upload a file" right under a chapter: adds a file to a chapter that is already saved. Admins only. */
export function ChapterFileUpload({
  gradeId,
  chapterId,
  chapterName,
  open = false,
}: {
  gradeId: string;
  chapterId: string;
  chapterName: string;
  /** Opened already, for a chapter that has no file yet. */
  open?: boolean;
}) {
  const [status, setStatus] = useState<{ busy?: boolean; error?: string; done?: string }>({});
  const form = useRef<HTMLFormElement>(null);
  // Stays open after the upload, so the "Uploaded" message can be seen.
  const [isOpen, setOpen] = useState(open);

  async function upload(fd: FormData) {
    const file = fd.get("file");
    const bad = checkFile(file);
    if (bad || !(file instanceof File)) return setStatus({ error: bad ?? "Choose the file to upload." });
    setStatus({ busy: true });
    const title = String(fd.get("title") ?? "").trim() || chapterName || file.name;
    const sent = await sendFile({ gradeId, chapterId, file, title }).catch((e) => ({
      error: `The file didn't upload. Please try again. (Details: ${String(e)})`,
    }));
    if (sent.error) return setStatus({ error: sent.error });
    form.current?.reset();
    setStatus({ done: `Uploaded "${title}".` });
  }

  return (
    <details open={isOpen} onToggle={(e) => setOpen(e.currentTarget.open)} className="mt-3">
      <summary className="inline-block cursor-pointer rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">
        Upload a file
      </summary>
      <form ref={form} onSubmit={(e) => {
        // Handled here (not as a form action) so what was typed stays in the boxes if something goes wrong.
        e.preventDefault();
        void upload(new FormData(e.currentTarget));
      }} className="mt-3 grid gap-3 rounded-xl bg-slate-50 p-4">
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
          <input name="title" maxLength={200} placeholder="Leave blank to use the chapter name" className={field} />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button
            disabled={status.busy}
            className="rounded-full bg-brand px-6 py-2.5 font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
          >
            {status.busy ? "Uploading…" : "Upload to this chapter"}
          </button>
          <p role="status" className={`text-sm ${status.error ? "text-red-700" : "text-green-700"}`}>
            {status.error ?? status.done}
          </p>
        </div>
      </form>
    </details>
  );
}
