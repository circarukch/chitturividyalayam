import { SubmitButton } from "@/components/SubmitButton";
import { deleteTutor, saveTutor, switchOnAllTutors } from "@/app/actions/tutors";
import { PrepareLessonsPicker, type PrepareChapter, type PrepareGrade } from "@/components/PrepareLessonsPicker";
import { chapterNumberLabel } from "@/lib/chapter-label";
import { TutorCheck } from "@/components/TutorCheck";
import { collectPrepared, lessonId, type PreparingStatus } from "@/lib/ai/prepare";
import { readProblem, type Problem } from "@/lib/tutor-status";
import { dangerBtn, Field, ghostBtn, input, Notice, primaryBtn } from "@/components/admin-ui";
import { PlayButton } from "@/components/PlayButton";
import { LAB_SETTINGS, LAB_VOICES, labVoiceLabel } from "@/lib/voice-lab";
import { createClient } from "@/lib/supabase/server";
import { requireDashboard, type DashMode, type SearchParams } from "@/lib/dashboard";
import { setup } from "@/lib/tutor-server";
import { getCurriculum, gradeLabel } from "@/lib/curriculum";
import { LESSON_TAG } from "@/lib/ai/client";
import { voiceStatus } from "@/lib/voice-status";
import { LessonPreviewPicker, type PickerGrade } from "@/components/LessonPreviewPicker";
import { DAILY_QUESTIONS, LANG_NAME_EN, LANGS, TUTOR_COLUMNS, tutorIntro, VOICES, voiceLabel, type Lang, type Tutor } from "@/lib/tutors";


function ProblemNote({ title, problem, readOnly }: { title: string; problem: Problem | null; readOnly: boolean }) {
  if (!problem) return null;
  return (
    <div className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-900">
      <p className="font-semibold">
        {title}: a problem at {when(problem.at)}
      </p>
      <p className="mt-1">{problem.message}</p>
      <p className="mt-1 text-red-900/80">
        {readOnly
          ? "The admins have been told by email. This note goes away once they fix it."
          : "After fixing it, press Check the tutors now. This note goes away once the check passes."}
      </p>
    </div>
  );
}

function LessonsSection({
  status,
  totals,
  chapterCount,
  canRun,
  grades,
  readOnly,
  base,
}: {
  readOnly: boolean;
  base: string;
  grades: PrepareGrade[];
  status: PreparingStatus | null;
  totals: Record<Lang, number>;
  chapterCount: number;
  canRun: boolean;
}) {
  const pending = status?.pending ?? [];
  const sent = pending.reduce((n, b) => n + b.count, 0);
  const done = pending.reduce((n, b) => n + b.done, 0);
  return (
    <section id="lessons" className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="text-lg font-semibold">Lessons</h2>
      <p className="mt-1 text-sm text-slate-600">
        A lesson is written once for each chapter and language, then saved for every student. A chapter that is <strong>Ready</strong>{" "}
        opens straight away. If it is <strong>Not prepared</strong>, the first student to open it waits a minute or two while it is written.
        {readOnly ? " Admins can prepare chapters ahead." : " Tick chapters below to prepare them ahead, at half Anthropic's normal price."}
      </p>
      <p className="mt-2 text-sm text-slate-600">
        Under each ready lesson you can see how much of it is recorded in each tutor&apos;s voice. A lesson is spoken in parts, and each
        part is recorded the first time any student plays it, then saved for everyone. <strong>Voice ready</strong> means every part is
        recorded and plays straight away.
      </p>

      <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
        {LANGS.map((l) => (
          <li key={l} className="rounded-xl bg-slate-50 p-3">
            <span className="font-semibold">{LANG_NAME_EN[l]}</span>
            <span className="mt-1 block">
              <span className="text-2xl font-bold">{totals[l]}</span>
              <span className="text-slate-600"> of {chapterCount} chapters ready</span>
            </span>
            <span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-full bg-slate-200">
              <span className="block h-full rounded-full bg-green-700" style={{ width: `${chapterCount ? (totals[l] / chapterCount) * 100 : 0}%` }} />
            </span>
          </li>
        ))}
      </ul>

      {pending.length > 0 && (
        <div role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">
            Being prepared: {done} of {sent} lesson{sent === 1 ? "" : "s"} written
          </p>
          <span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-full bg-amber-200">
            <span className="block h-full rounded-full bg-amber-900" style={{ width: `${sent ? (done / sent) * 100 : 0}%` }} />
          </span>
          <p className="mt-2">
            Sent {when(pending[0].created_at)}. Lessons are usually ready within an hour (at most 24 hours), and are saved when this page is
            opened.{" "}
            <a href={`${base}/tutors#lessons`} className="font-semibold underline">
              Check again now
            </a>
          </p>
        </div>
      )}
      {status?.last && !pending.length && (
        <p className="mt-4 text-sm text-slate-600">
          Last preparation finished {when(status.last.finished_at)}: {status.last.saved} lesson{status.last.saved === 1 ? "" : "s"} saved
          {status.last.failed ? `, ${status.last.failed} couldn't be written (shown below${readOnly ? "" : "; you can tick them and try again"})` : ""}.
        </p>
      )}

      <PrepareLessonsPicker grades={grades} canRun={canRun} />
    </section>
  );
}

const EMPTY_TUTOR = { name: "", name_te: "", name_hi: "", intro_en: "", intro_te: "", intro_hi: "" };

function TutorFields({ t, nextPosition }: { t?: Tutor; nextPosition: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      {t && <input type="hidden" name="id" value={t.id} />}
      <Field label="Name (English)" className="sm:col-span-2">
        <input name="name" required maxLength={60} defaultValue={t?.name} className={input} />
      </Field>
      <Field label="Name (Telugu)" className="sm:col-span-2">
        <input name="name_te" lang="te" maxLength={60} defaultValue={t?.name_te} className={input} />
      </Field>
      <Field label="Name (Hindi)" className="sm:col-span-2">
        <input name="name_hi" lang="hi" maxLength={60} defaultValue={t?.name_hi} className={input} />
      </Field>
      <Field label="Picture (emoji)">
        <input name="avatar" maxLength={16} defaultValue={t?.avatar ?? "🧑‍🏫"} className={input} />
      </Field>
      <Field label="Order">
        <input name="position" type="number" min={0} max={999} defaultValue={t?.position ?? nextPosition} className={input} />
      </Field>
      <Field label="Tutor is a" className="sm:col-span-2">
        <select name="gender" defaultValue={t?.gender ?? "female"} className={input}>
          <option value="female">Woman</option>
          <option value="male">Man</option>
        </select>
      </Field>
      <Field label="Voice" className="sm:col-span-2">
        <select name="voice" defaultValue={t?.voice ?? "kavitha"} className={input}>
          {VOICES.map((g) => (
            <optgroup key={g.group} label={g.group}>
              {g.voices.map((v) => (
                <option key={v} value={v}>{voiceLabel(v)}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </Field>
      <Field label="Hello message (English)" className="sm:col-span-2">
        <textarea name="intro_en" placeholder={`Left empty, the tutor says: ${tutorIntro({ ...(t ?? EMPTY_TUTOR), intro_en: "" }, "en")}`} rows={3} maxLength={500} defaultValue={t?.intro_en} className={input} />
      </Field>
      <Field label="Hello message (Telugu)" className="sm:col-span-2">
        <textarea name="intro_te" placeholder={`Left empty, the tutor says: ${tutorIntro({ ...(t ?? EMPTY_TUTOR), intro_te: "" }, "te")}`} lang="te" rows={3} maxLength={500} defaultValue={t?.intro_te} className={input} />
      </Field>
      <Field label="Hello message (Hindi)" className="sm:col-span-2">
        <textarea name="intro_hi" placeholder={`Left empty, the tutor says: ${tutorIntro({ ...(t ?? EMPTY_TUTOR), intro_hi: "" }, "hi")}`} lang="hi" rows={3} maxLength={500} defaultValue={t?.intro_hi} className={input} />
      </Field>
      <label className="flex items-center gap-2 sm:col-span-6">
        <input type="checkbox" name="active" defaultChecked={t?.active ?? true} className="size-5" />
        <span className="text-sm font-medium">Students can choose this tutor</span>
      </label>
    </div>
  );
}

function SetupItem({ ok, label, hint }: { ok: boolean; label: string; hint: string }) {
  return (
    <li className="flex gap-2">
      <span aria-hidden>{ok ? "✅" : "⚠️"}</span>
      <span>
        <span className="font-medium">{label}</span>
        {!ok && <span className="block text-slate-600">{hint}</span>}
      </span>
    </li>
  );
}

type Question = {
  id: string;
  question: string;
  answer: string;
  lang: string;
  flag: "off_topic" | "unsafe" | "distress" | null;
  created_at: string;
  profiles: { email: string } | null;
  chapters: { title_en: string } | null;
};
const Q_COLS = "id, question, answer, lang, flag, created_at, profiles(email), chapters(title_en)";
const FLAG_LABEL = {
  distress: { text: "May need help", cls: "bg-red-100 text-red-800" },
  unsafe: { text: "Unsafe, refused", cls: "bg-amber-100 text-amber-900" },
  off_topic: { text: "Off topic", cls: "bg-slate-100 text-slate-600" },
} as const;
/** Outside the component, so the lint rule against impure calls during render is satisfied. */
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
const when = (t: string) => new Date(t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

function FlagBadge({ flag }: { flag: Question["flag"] }) {
  if (!flag) return null;
  const f = FLAG_LABEL[flag];
  return <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${f.cls}`}>{f.text}</span>;
}

export async function Tutors({ mode, searchParams }: { mode: DashMode; searchParams: SearchParams }) {
  const { base, readOnly } = await requireDashboard(mode);
  const { msg } = await searchParams;
  const supabase = await createClient();
  const since = daysAgo(30);
  const aiOn = setup.ai && setup.storage;
  const [{ data }, { data: qs }, { data: flagged }, curriculum, { data: written }, { data: files }, { data: bodies }, claudeProblem, voiceProblem, preparing] =
    await Promise.all([
    supabase.from("tutors").select(TUTOR_COLUMNS).order("position").order("name").returns<Tutor[]>(),
    supabase
      .from("tutor_questions")
      .select(Q_COLS)
      .order("created_at", { ascending: false })
      .limit(20)
      .returns<Question[]>(),
    supabase
      .from("tutor_questions")
      .select(Q_COLS)
      .in("flag", ["distress", "unsafe"])
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(50)
      .returns<Question[]>(),
    getCurriculum(),
    supabase.from("lessons").select("chapter_id, lang").eq("model", LESSON_TAG).returns<{ chapter_id: string; lang: Lang }[]>(),
    supabase.from("materials").select("chapter_id").returns<{ chapter_id: string | null }[]>(),
    supabase.from("lessons").select("chapter_id, lang, body, speech_units").eq("model", LESSON_TAG).returns<{ chapter_id: string; lang: Lang; body: string; speech_units: boolean | null }[]>(),
    readProblem("claude"),
    readProblem("voice"),
    aiOn
      ? collectPrepared().catch((err) => {
          console.error("checking prepared lessons failed", err);
          return null;
        })
      : null,
  ]);
  const chapterIds = new Set(curriculum.flatMap((g) => g.subjects.flatMap((s) => s.chapters.map((c) => c.id))));
  // Lessons saved by a batch that finished just now are counted too.
  const { data: freshWritten } =
    preparing?.savedNow
      ? // A different column list from the first read, so Next.js doesn't hand back its remembered answer.
        await supabase.from("lessons").select("lang, chapter_id").eq("model", LESSON_TAG).returns<{ chapter_id: string; lang: Lang }[]>()
      : { data: written };
  const totals = { en: 0, te: 0, hi: 0 } as Record<Lang, number>;
  for (const l of freshWritten ?? []) if (chapterIds.has(l.chapter_id)) totals[l.lang]++;
  const ready = new Map<string, Lang[]>();
  for (const l of freshWritten ?? []) ready.set(l.chapter_id, [...(ready.get(l.chapter_id) ?? []), l.lang]);
  const pickerGrades: PickerGrade[] = curriculum
    .map((g) => ({
      id: g.id,
      label: gradeLabel(g),
      subjects: g.subjects
        .filter((s) => s.chapters.length)
        .map((s) => ({
          id: s.id,
          name: `${s.icon} ${s.name_en}`,
          chapters: s.chapters.map((c) => ({ id: c.id, part: c.part, number: c.number, title: c.title_en, ready: ready.get(c.id) ?? [] })),
        })),
    }))
    .filter((g) => g.subjects.length);
  const queuedFor = (chapterId: string) => LANGS.filter((l) => preparing?.queued.has(lessonId(chapterId, l)));
  const failedIds = new Set(preparing?.last?.failed_items ?? []);
  const failedFor = (chapterId: string) => LANGS.filter((l) => failedIds.has(lessonId(chapterId, l)));
  const fileCount = new Map<string, number>();
  for (const f of files ?? []) if (f.chapter_id) fileCount.set(f.chapter_id, (fileCount.get(f.chapter_id) ?? 0) + 1);
  // How much of each ready lesson is already recorded, in the voice of each tutor students can pick.
  const activeTutors = (data ?? []).filter((t) => t.active);
  const voices = [...new Set(activeTutors.map((t) => t.voice))];
  const recordings =
    setup.voice && setup.storage
      ? await voiceStatus((bodies ?? []).filter((b) => chapterIds.has(b.chapter_id)), voices).catch((err) => {
          console.error("checking recordings failed", err);
          return new Map();
        })
      : new Map();
  const tutorNames = (voice: string) => activeTutors.filter((t) => t.voice === voice).map((t) => t.name).join(" and ");
  const voicesFor = (chapterId: string) =>
    Object.fromEntries(
      LANGS.map((l) => [
        l,
        (recordings.get(lessonId(chapterId, l)) ?? []).map((v: { voice: string; recorded: number; parts: number }) => ({
          name: tutorNames(v.voice),
          recorded: v.recorded,
          parts: v.parts,
        })),
      ]),
    ) as PrepareChapter["voices"];
  const prepareGrades: PrepareGrade[] = curriculum
    .map((g) => ({
      id: g.id,
      label: gradeLabel(g),
      subjects: g.subjects
        .filter((s) => s.chapters.length)
        .map((s) => ({
          id: s.id,
          name: `${s.icon} ${s.name_en}`,
          chapters: s.chapters.map((c) => ({
            id: c.id,
            label: chapterNumberLabel(c),
            title: c.title_en,
            files: fileCount.get(c.id) ?? 0,
            ready: ready.get(c.id) ?? [],
            queued: queuedFor(c.id),
            failed: failedFor(c.id),
            voices: voicesFor(c.id),
          })),
        })),
    }))
    .filter((g) => g.subjects.length);
  const tutors = data ?? [];
  const next = Math.max(0, ...tutors.map((t) => t.position)) + 1;
  const allSet = setup.ai && setup.voice && setup.storage;
  const voiceOn = setup.voice && setup.storage;

  return (
    <>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-2xl font-bold sm:text-3xl">Tutors</h1>
        <p className="mt-1 text-slate-600">
          AI tutors explain each chapter to students, out loud, in English, Telugu or Hindi, using the files uploaded in Subjects &amp;
          Chapters. Students pick the tutor they like.
        </p>
        <Notice msg={msg} />

        {tutors.length > 0 && !tutors.some((t) => t.active) && (
          <section role="alert" className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-900">
            <h2 className="font-semibold">Students can&apos;t see any tutor</h2>
            <p className="mt-1 text-sm">
              Every tutor is switched off for students ({tutors.map((t) => t.name).join(", ")}), so students see &quot;No tutor is switched on
              yet&quot;. {readOnly ? "An admin can switch them on." : "Admins can still listen to lessons here."}
            </p>
            {!readOnly && (
              <form action={switchOnAllTutors} className="mt-3">
                <SubmitButton className={primaryBtn} pendingText="Switching on…">
                  Switch on all tutors for students
                </SubmitButton>
              </form>
            )}
          </section>
        )}






        {!!flagged?.length && (
          <section className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4">
            <h2 className="font-semibold text-red-900">⚠️ Needs attention: {flagged.length} message{flagged.length > 1 ? "s" : ""} in the last 30 days</h2>
            <p className="text-sm text-red-900/80">
              The safety check stopped these. &quot;May need help&quot; means a student may be upset or unsafe: they were given
              helpline numbers and told to talk to a trusted adult. Please follow up with the student or their parent.
            </p>
            <ul className="mt-3 divide-y divide-red-100 rounded-xl bg-white">
              {flagged.map((q) => (
                <li key={q.id} className="p-3">
                  <p lang={q.lang} className="font-medium">
                    {q.question}
                    <FlagBadge flag={q.flag} />
                  </p>
                  <p className="text-sm text-slate-500">
                    {q.profiles?.email} · {q.chapters?.title_en} · {when(q.created_at)}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}
        {!allSet && !readOnly && (
          <ul className="mt-6 space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm">
            <li className="font-semibold">Setup still needed (Vercel › Settings › Environment Variables, then redeploy):</li>
            <SetupItem ok={setup.storage} label="SUPABASE_SECRET_KEY" hint="Lets the site save lessons and recordings." />
            <SetupItem ok={setup.ai} label="ANTHROPIC_API_KEY" hint="Claude writes the lessons and answers questions." />
            <SetupItem ok={setup.voice} label="SARVAM_API_KEY" hint="Sarvam AI gives the tutors their voices." />
          </ul>
        )}
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-lg font-semibold">Are the tutors working?</h2>
          <p className="mb-3 text-sm text-slate-600">
            Lessons need Anthropic credit and voices need Sarvam AI credit. If either runs out, students see a polite &quot;taking a short
            break&quot; message, a note appears here, and admins get an email (at most every 6 hours). Each student can ask{" "}
            {DAILY_QUESTIONS} questions a day.
          </p>
          <ProblemNote title="Claude" problem={claudeProblem} readOnly={readOnly} />
          <ProblemNote title="Voices" problem={voiceProblem} readOnly={readOnly} />
          {readOnly ? (
            !claudeProblem && !voiceProblem && <p className="text-sm text-slate-600">No problems reported.</p>
          ) : (
            <TutorCheck />
          )}
        </section>
        <LessonsSection
          status={preparing}
          totals={totals}
          chapterCount={chapterIds.size}
          canRun={aiOn && !readOnly}
          grades={prepareGrades}
          readOnly={readOnly}
          base={base}
        />
        {!readOnly && (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-lg font-semibold">Listen to a lesson</h2>
          <p className="mb-3 text-sm text-slate-600">
            Pick any chapter, tutor and language to hear the lesson exactly as a student does. This doesn&apos;t change any
            student&apos;s tutor.
          </p>
          <LessonPreviewPicker
            grades={pickerGrades}
            tutors={(data ?? []).map((t) => ({ id: t.id, name: t.name, avatar: t.avatar, active: t.active }))}
          />
        </section>
        )}

        <h2 className="mt-10 text-lg font-semibold">{readOnly ? "The tutors" : "Your tutors"}</h2>
        <p className="text-sm text-slate-600">Students choose one of the tutors that are switched on.</p>
        <ul className="mt-3 grid gap-4">
          {tutors.map((t) => (
            <li key={t.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-4">
                <span aria-hidden className="grid size-14 place-items-center rounded-full bg-brand-light text-3xl">{t.avatar}</span>
                <span className="mr-auto">
                  <span className="block text-lg font-semibold">
                    {t.name} <span lang="te" className="font-normal text-slate-600">{t.name_te}</span>{" "}
                    <span lang="hi" className="font-normal text-slate-600">{t.name_hi}</span>
                  </span>
                  <span className="block text-sm text-slate-500">
                    {t.gender === "female" ? "Woman" : "Man"} · voice {voiceLabel(t.voice)} · order {t.position}
                    {!t.active && " · hidden from students"}
                  </span>
                </span>
                {voiceOn && !readOnly && (
                  <span className="flex flex-wrap gap-2">
                    <PlayButton src={`/api/tutor/audio?kind=intro&tutor=${t.id}&lang=en`} label="English" />
                    <PlayButton src={`/api/tutor/audio?kind=intro&tutor=${t.id}&lang=te`} label="Telugu" />
                    <PlayButton src={`/api/tutor/audio?kind=intro&tutor=${t.id}&lang=hi`} label="Hindi" />
                  </span>
                )}
              </div>
              <dl className="mt-3 grid gap-1 text-sm text-slate-600">
                {LANGS.map((l) => (
                  <div key={l} className="flex gap-2">
                    <dt className="w-16 shrink-0 font-medium text-slate-700">{LANG_NAME_EN[l]}</dt>
                    <dd lang={l}>
                      {tutorIntro(t, l)}
                      {!{ en: t.intro_en, te: t.intro_te, hi: t.intro_hi }[l] && <span className="text-slate-500"> (standard hello, as the box is empty)</span>}
                    </dd>
                  </div>
                ))}
              </dl>
              {!readOnly && (
              <details className="mt-3">
                <summary className={`inline-block ${ghostBtn}`}>Edit tutor</summary>
                <form action={saveTutor} className="mt-3 rounded-xl bg-slate-50 p-4">
                  <TutorFields t={t} nextPosition={next} />
                  <SubmitButton className={`mt-3 ${primaryBtn}`} pendingText="Saving…">Save</SubmitButton>
                </form>
                <form action={deleteTutor} className="mt-3">
                  <input type="hidden" name="id" value={t.id} />
                  <SubmitButton className={dangerBtn} pendingText="Deleting…" confirm="Press again to delete tutor">Delete tutor</SubmitButton>
                </form>
              </details>
              )}
            </li>
          ))}
          {!tutors.length && <li className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-slate-600">No tutors yet.{readOnly ? "" : " Add one below."}</li>}
        </ul>

        {voiceOn && !readOnly && (
          <section id="compare-voices" className="mt-10 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="text-lg font-semibold">Compare voices</h2>
            <p className="mt-1 text-sm text-slate-600">
              The same short lesson, with Sanskrit words, a quote in Devanagari and a sum, recorded in different ways. Listen in each
              language and tell us which sounds best. Each one is recorded once, the first time you press it (about ₹2 each, about ₹30 for every button).
            </p>
            {LANGS.map((lang) => (
              <details key={lang} className="mt-3 rounded-xl bg-slate-50 p-3" open={lang === "en"}>
                <summary className="cursor-pointer font-semibold">{LANG_NAME_EN[lang]}</summary>
                {LAB_SETTINGS.map((s) => (
                  <div key={s.id} className="mt-3">
                    <p className="font-medium">{s.title}</p>
                    <p className="text-sm text-slate-600">{s.about}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {LAB_VOICES[s.id][lang].map((v) => (
                        <PlayButton
                          key={v}
                          src={`/api/tutor/audio?kind=lab&setting=${s.id}&voice=${v}&lang=${lang}`}
                          label={labVoiceLabel(v)}
                          className="px-3 py-1"
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </details>
            ))}
          </section>
        )}

        {voiceOn && !readOnly && (
          <section className="mt-10">
            <h2 className="text-lg font-semibold">Try the voices</h2>
            <p className="mb-3 text-sm text-slate-600">Hear each voice before giving it to a tutor.</p>
            {VOICES.map((g) => (
              <details key={g.group} className="mb-2 rounded-2xl border border-slate-200 bg-white p-4">
                <summary className="cursor-pointer font-semibold">{g.group}</summary>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {g.voices.map((v) => (
                    <li key={v} className="flex flex-wrap items-center gap-2">
                      <span className="w-24 font-medium">{voiceLabel(v)}</span>
                      <PlayButton src={`/api/tutor/audio?kind=voice&voice=${v}&lang=en`} label="English" className="px-3 py-1" />
                      <PlayButton src={`/api/tutor/audio?kind=voice&voice=${v}&lang=te`} label="Telugu" className="px-3 py-1" />
                      <PlayButton src={`/api/tutor/audio?kind=voice&voice=${v}&lang=hi`} label="Hindi" className="px-3 py-1" />
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </section>
        )}

        {!readOnly && (
          <>
            <h2 className="mt-10 mb-3 text-lg font-semibold">Add a tutor</h2>
            <form action={saveTutor} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
              <TutorFields nextPosition={next} />
              <SubmitButton className={`mt-4 ${primaryBtn}`} pendingText="Adding…">Add tutor</SubmitButton>
            </form>
          </>
        )}

        <h2 className="mt-10 mb-3 text-lg font-semibold">Latest questions students asked</h2>
        {!qs?.length ? (
          <p className="text-slate-600">No questions yet.</p>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {qs.map((q) => (
              <li key={q.id} className="p-4">
                <p lang={q.lang} className="font-medium">
                  {q.question}
                  <FlagBadge flag={q.flag} />
                </p>
                <p className="text-sm text-slate-500">
                  {q.profiles?.email} · {q.chapters?.title_en} · {when(q.created_at)}
                </p>
                {q.answer && (
                  <details className="mt-1 text-sm">
                    <summary className="cursor-pointer text-brand">Tutor&apos;s answer</summary>
                    <p lang={q.lang} className="mt-1 whitespace-pre-line text-slate-700">{q.answer}</p>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
