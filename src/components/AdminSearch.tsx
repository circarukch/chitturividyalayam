"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { input } from "./admin-ui";
import { Spinner } from "./PageLoading";

/** The Student sign-ups search bar. It shows "Searching…" straight away while the results load. */
export function AdminSearch({ query, tab, grade = "", base = "/admin" }: { query: string; tab: string; grade?: string; base?: string }) {
  const router = useRouter();
  const [searching, startSearch] = useTransition();
  return (
    <form
      action={base}
      role="search"
      className="mt-4 flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const params = new URLSearchParams();
        if (tab !== "pending") params.set("tab", tab);
        if (grade) params.set("grade", grade);
        const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
        if (q) params.set("q", q);
        startSearch(() => router.push(params.size ? `${base}?${params}` : base));
      }}
    >
      {tab !== "pending" && <input type="hidden" name="tab" value={tab} />}
      {grade && <input type="hidden" name="grade" value={grade} />}
      <label className="relative min-w-0 flex-1">
        <span className="sr-only">Search students</span>
        <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Search by student or parent name, email or mobile number"
          autoComplete="off"
          className={`${input} py-2.5 pl-10`}
        />
      </label>
      <button
        disabled={searching}
        className="inline-flex shrink-0 items-center gap-2 rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:cursor-wait disabled:opacity-70"
      >
        {searching && <Spinner />}
        {searching ? "Searching…" : "Search"}
      </button>
    </form>
  );
}
