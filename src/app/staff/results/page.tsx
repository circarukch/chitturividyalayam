import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { getChapter } from "@/data/curriculum";
import { getDictionary } from "@/lib/i18n/server";
import { requireStaff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Test results" };

export default async function ResultsPage() {
  const { lang, t } = await getDictionary();
  if (!(await requireStaff("/staff/results"))) {
    return <p className="rounded-2xl bg-amber-50 p-6 text-amber-900">{t.staffOnly}</p>;
  }

  const supabase = await createClient();
  const { data: attempts } = await supabase
    .from("exam_attempts")
    .select("id, subject, chapter, format, status, total_score, max_score, staff_reviewed, submitted_at, profiles(full_name, school)")
    .neq("status", "in_progress")
    .order("submitted_at", { ascending: false })
    .limit(200);

  const dateFmt = new Intl.DateTimeFormat(lang === "te" ? "te-IN" : "en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

  return (
    <div>
      <Link href="/staff" className="text-sm text-brand hover:underline">← {t.dashboard}</Link>
      <h1 className="mt-2 mb-6 text-2xl font-bold sm:text-3xl">{t.results}</h1>
      {!attempts?.length ? (
        <p className="text-slate-600">{t.noResults}</p>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {attempts.map((a) => {
            const found = getChapter(a.subject, a.chapter);
            const student = (Array.isArray(a.profiles) ? a.profiles[0] : a.profiles) as { full_name: string | null; school: string | null } | null;
            return (
              <li key={a.id}>
                <Link href={`/staff/results/${a.id}`} className="grid gap-1 p-4 hover:bg-slate-50 sm:grid-cols-[1.2fr_2fr_auto_auto] sm:items-center sm:gap-4">
                  <span>
                    <span className="font-semibold">{student?.full_name ?? "—"}</span>
                    {student?.school && <span className="block text-xs text-slate-500">{student.school}</span>}
                  </span>
                  <span className="text-sm">
                    {found ? `${found.subject.name[lang]} · ${found.chapter.title[lang]}` : `${a.subject} / ${a.chapter}`}
                    <span className="block text-xs text-slate-500">{a.submitted_at && dateFmt.format(new Date(a.submitted_at))}</span>
                  </span>
                  <span className="font-semibold tabular-nums">
                    {a.total_score ?? "–"} / {a.max_score}
                  </span>
                  <StatusBadge status={a.status} reviewed={a.staff_reviewed} t={t} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
