"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "./PageLoading";

type Result = { ok: boolean; message: string };
type Results = { claude: Result; voice: Result; storage: Result; students: Result };

const ROWS: { key: keyof Results; label: string }[] = [
  { key: "claude", label: "Claude (writes lessons and answers)" },
  { key: "voice", label: "Sarvam AI (tutor voices)" },
  { key: "storage", label: "Saving lessons and recordings" },
  { key: "students", label: "Tutors students can choose" },
];

/** Admins press this to see, right now, whether the tutors can write, speak and save. */
export function TutorCheck() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Results | null>(null);
  const [failed, setFailed] = useState(false);

  async function check() {
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch("/api/tutor/check", { method: "POST" });
      if (!res.ok) throw new Error(String(res.status));
      setResults((await res.json()) as Results);
      router.refresh(); // a fixed problem disappears from the notes above
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={check}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-70"
      >
        {busy && <Spinner className="size-4" />}
        {busy ? "Checking…" : "Check the tutors now"}
      </button>
      {failed && <p className="mt-2 text-sm text-red-700">The check didn&apos;t run. Please try again.</p>}
      {results && (
        <ul className="mt-3 space-y-2 text-sm">
          {ROWS.map(({ key, label }) => (
            <li key={key} className={`rounded-xl p-3 ${results[key].ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-900"}`}>
              <span className="font-semibold">
                {label}: {results[key].ok ? "OK" : "Not working"}
              </span>
              <span className="block">{results[key].message}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
