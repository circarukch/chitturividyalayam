/**
 * Shown the moment a link is pressed, while the next page is fetched, so every click gets an
 * instant answer. The grey blocks roughly match the shape of a page.
 */
export function PageLoading({ narrow = false }: { narrow?: boolean }) {
  return (
    <main className={`mx-auto px-4 py-8 ${narrow ? "max-w-3xl" : "max-w-5xl"}`} aria-busy="true">
      <p role="status" className="flex items-center gap-3 text-sm font-medium text-slate-600">
        <Spinner />
        Loading…
      </p>
      <div aria-hidden className="mt-5 animate-pulse space-y-4">
        <div className="h-8 w-2/3 max-w-sm rounded-lg bg-slate-200" />
        <div className="h-4 w-1/2 max-w-xs rounded bg-slate-200" />
        <div className="h-28 rounded-2xl bg-slate-200/70" />
        <div className="h-28 rounded-2xl bg-slate-200/70" />
      </div>
    </main>
  );
}

/** A small turning circle, in the colour of the text around it. */
export function Spinner({ className = "size-4" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`}
    />
  );
}
