import type { Dictionary } from "@/lib/i18n/dictionary";

export function StatusBadge({ status, reviewed, t }: { status: string; reviewed: boolean; t: Dictionary }) {
  const [label, cls] = reviewed
    ? [t.statusReviewed, "bg-brand-light text-brand-dark"]
    : status === "graded"
      ? [t.statusGraded, "bg-sky-100 text-sky-800"]
      : status === "grading_failed"
        ? [t.statusGradingFailed, "bg-red-100 text-red-800"]
        : [t.statusGrading, "bg-amber-100 text-amber-800"];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>{label}</span>;
}
