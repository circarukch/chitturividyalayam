import Link from "next/link";
import { startLesson } from "@/app/actions/tutors";
import { SubmitButton } from "@/components/SubmitButton";
import { LANG_LABEL, LANG_NAME_EN, LANGS, type Lang, type Tutor } from "@/lib/tutors";

const card =
  "flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-brand-light/50 has-[:checked]:ring-2 has-[:checked]:ring-brand/30 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand";

/** After choosing a chapter: who teaches it and in which language. The last choices are ticked already. */
export function ChooseTutorAndLanguage({
  chapterPath,
  tutors,
  current,
  lang,
}: {
  chapterPath: string;
  tutors: Tutor[];
  current?: string;
  lang: Lang;
}) {
  if (!tutors.length) {
    return (
      <p className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-slate-600">
        The AI tutors aren&apos;t ready yet. You can still open the study materials below.
      </p>
    );
  }
  return (
    <form action={startLesson} className="mt-8 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <input type="hidden" name="chapter_path" value={chapterPath} />
      <fieldset>
        <legend className="text-lg font-semibold">1. Choose your tutor</legend>
        <p className="mt-1 text-sm text-slate-600">
          Our tutors are AI (computer programs), not real people.{" "}
          <Link href={`/tutors?back=${encodeURIComponent(chapterPath)}`} className="font-semibold text-brand underline">
            Hear their voices
          </Link>
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {tutors.map((t) => (
            <label key={t.id} className={card}>
              <input type="radio" name="tutor_id" value={t.id} defaultChecked={t.id === (current ?? tutors[0].id)} required className="sr-only" />
              <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-light text-3xl">
                {t.avatar}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">{t.name}</span>
                <span className="block text-sm text-slate-600">
                  <span lang="te">{t.name_te}</span>
                  {t.name_hi && <span lang="hi"> · {t.name_hi}</span>}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-lg font-semibold">2. Choose the language</legend>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {LANGS.map((l) => (
            <label key={l} className={`${card} flex-col justify-center gap-0 text-center`}>
              <input type="radio" name="lang" value={l} defaultChecked={l === lang} required className="sr-only" />
              <span lang={l} className="text-lg font-semibold">{LANG_LABEL[l]}</span>
              {l !== "en" && <span className="text-xs text-slate-500">{LANG_NAME_EN[l]}</span>}
            </label>
          ))}
        </div>
      </fieldset>

      <SubmitButton
        pendingText="Opening…"
        className="mt-6 w-full rounded-full bg-accent px-6 py-3 font-semibold text-white shadow hover:bg-accent-dark sm:w-auto"
      >
        Start the lesson
      </SubmitButton>
    </form>
  );
}
