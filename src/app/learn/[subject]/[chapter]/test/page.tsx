import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StartExamForm } from "@/components/StartExamForm";
import { getChapter } from "@/data/curriculum";
import { getDictionary } from "@/lib/i18n/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentProfile } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Chapter test" };

// Writing a new paper can take a minute or two.
export const maxDuration = 300;

export default async function TestPage({ params }: PageProps<"/learn/[subject]/[chapter]/test">) {
  const { subject: s, chapter: c } = await params;
  const found = getChapter(s, c);
  if (!found) notFound();
  const { subject, chapter } = found;
  const { lang, t } = await getDictionary();
  const profile = await getCurrentProfile();
  const admin = createAdminClient();

  const past =
    profile && admin
      ? ((
          await admin
            .from("exam_attempts")
            .select("id, status, format, created_at, submitted_at")
            .match({ user_id: profile.id, subject: subject.slug, chapter: chapter.slug })
            .order("created_at", { ascending: false })
            .limit(10)
        ).data ?? [])
      : [];

  const formatLabel: Record<string, string> = { mcq: t.formatMcq, written: t.formatWritten, mixed: t.formatMixed };
  const dateFmt = new Intl.DateTimeFormat(lang === "te" ? "te-IN" : "en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/learn/${subject.slug}/${chapter.slug}`} className="text-sm text-brand hover:underline">
        ← {t.backToChapter}
      </Link>
      <p className="mt-3 text-sm text-slate-500">{subject.name[lang]} · {t.chapter} {chapter.number}</p>
      <h1 className="text-2xl font-bold sm:text-3xl">{t.testTitle}: {chapter.title[lang]}</h1>
      <p className="mt-2 text-slate-600">{t.testSoon} {t.untimed}</p>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        {profile && admin ? (
          <StartExamForm
            subject={subject.slug}
            chapter={chapter.slug}
            options={[
              { value: "mcq", label: t.formatMcq, desc: t.formatMcqDesc },
              { value: "written", label: t.formatWritten, desc: t.formatWrittenDesc },
              { value: "mixed", label: t.formatMixed, desc: t.formatMixedDesc },
            ]}
            t={{
              chooseFormat: t.chooseFormat,
              startTest: t.startTest,
              preparingTest: t.preparingTest,
              errors: {
                "login-required": t.errLogin,
                "daily-limit": t.errDailyTests,
                "not-configured": t.errTestNotConfigured,
                failed: t.errTestFailed,
              },
            }}
          />
        ) : (
          <p className="text-slate-600">{profile ? t.errTestNotConfigured : t.errLogin}</p>
        )}
      </div>

      {past.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-semibold">{t.pastTests}</h2>
          <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {past.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <span>
                  <span className="font-medium">{formatLabel[a.format]}</span>
                  <span className="block text-sm text-slate-500">{dateFmt.format(new Date(a.submitted_at ?? a.created_at))}</span>
                </span>
                {a.status === "in_progress" ? (
                  <Link href={`/exam/${a.id}`} className="rounded-full border border-brand px-4 py-1.5 text-sm font-semibold text-brand">
                    {t.continueTest}
                  </Link>
                ) : (
                  <span className="rounded-full bg-brand-light px-3 py-1 text-sm text-brand-dark">✓ {t.submittedOn}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
