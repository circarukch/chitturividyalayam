import { stopViewAs } from "@/app/actions/view-as";
import { SubmitButton } from "./SubmitButton";

/**
 * Shown across the top while an admin looks at another role's dashboard, so it's always clear
 * this is a preview and not the admin's own page.
 */
export function PreviewBanner({ what, who }: { what: string; who?: string | null }) {
  return (
    <div role="note" className="bg-[#8a4a22] text-[#fffaf3] pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 text-sm">
        <p className="mr-auto">
          <span className="font-semibold">Admin preview:</span> you are seeing the {what}
          {who ? <> as <span className="font-semibold">{who}</span> sees it</> : null}. Forms that would change{" "}
          {who ? "their" : "anyone's"} account are switched off.
        </p>
        <form action={stopViewAs}>
          <SubmitButton
            pendingText="Closing…"
            className="rounded-full bg-[#fffaf3] px-4 py-1.5 text-sm font-semibold text-[#8a4a22] hover:bg-[#f3e4d6]"
          >
            Exit preview
          </SubmitButton>
        </form>
      </div>
    </div>
  );
}

/** Stands in for a form that is switched off in an admin preview. */
export function PreviewOff({ children = "This form is switched off in the admin preview." }: { children?: React.ReactNode }) {
  return <p className="mt-3 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-sm text-slate-500">{children}</p>;
}
