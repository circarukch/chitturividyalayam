import { SubmitButton } from "@/components/SubmitButton";
import { deleteMaterial, renameMaterial } from "@/app/actions/materials";
import { dangerBtn, ghostBtn, input, primaryBtn } from "@/components/admin-ui";
import { fileIcon, fileSize, type Material } from "@/lib/materials";

/** A chapter's uploaded files, each with rename and delete for admins (left out when read-only). */
export function MaterialList({ items, readOnly = false }: { items: Material[]; readOnly?: boolean }) {
  if (!items.length) return <p className="text-sm text-slate-500">No files yet.</p>;
  return (
    <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
      {items.map((m) => (
        <li key={m.id} className="p-3">
          <div className="flex flex-wrap items-center gap-3">
            <span aria-hidden className="text-2xl">{fileIcon(m.file_name)}</span>
            <a href={`/materials/${m.id}`} target="_blank" rel="noopener" className="mr-auto min-w-0 hover:underline">
              <span className="block break-words font-medium">{m.title}</span>
              <span className="block break-all text-sm text-slate-500">
                {m.file_name} · {fileSize(m.file_size)}
              </span>
            </a>
          </div>
          {!readOnly && (
          <details className="mt-2">
            <summary className={`inline-block ${ghostBtn}`}>Rename or delete</summary>
            <div className="mt-3 flex flex-wrap items-end gap-3 rounded-xl bg-slate-50 p-4">
              <form action={renameMaterial} className="flex min-w-0 flex-1 flex-wrap gap-2">
                <input type="hidden" name="id" value={m.id} />
                <input name="title" required maxLength={200} defaultValue={m.title} aria-label="Title" className={`min-w-48 flex-1 ${input}`} />
                <SubmitButton className={primaryBtn} pendingText="Saving…">Save</SubmitButton>
              </form>
              <form action={deleteMaterial}>
                <input type="hidden" name="id" value={m.id} />
                <SubmitButton className={dangerBtn} pendingText="Deleting…" confirm="Press again to delete file">Delete file</SubmitButton>
              </form>
            </div>
          </details>
          )}
        </li>
      ))}
    </ul>
  );
}
