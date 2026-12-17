import { SubmitButton } from "@/components/SubmitButton";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Notice } from "@/components/admin-ui";
import { chapterNumberLabel } from "@/lib/chapter-label";
import { getChapter } from "@/lib/curriculum";
import { canListen, isStaffViewer } from "@/lib/access";
import { showAdminTools } from "@/lib/view-as";
import { fileIcon, fileSize, MATERIAL_COLUMNS, type Material } from "@/lib/materials";
import { createClient, requireProfile } from "@/lib/supabase/server";
import { rewriteLesson } from "@/app/actions/tutors";
import { LESSON_TAG } from "@/lib/ai/client";
import { TutorLesson, type SavedProgress } from "@/components/TutorLesson";
import { getTutor, myTutor, setup } from "@/lib/tutor-server";
import { isLang, LANG_COOKIE, LANG_NAME_EN, type Lang } from "@/lib/tutors";
import { cookies } from "next/headers";
import { ChooseTutorAndLanguage } from "@/components/ChooseTutorAndLanguage";

export async function generateMetadata({ params }: PageProps<"/learn/[subjectId]/[chapterId]">): Promise<Metadata> {
  return { title: (await getChapter((await params).chapterId))?.chapter.title_en ?? "Chapter" };
}

export default async function ChapterPage({ params, searchParams }: PageProps<"/learn/[subjectId]/[chapterId]">) {
  const me = await requireProfile(canListen);
  const admin = await showAdminTools(me);
  const p = await params;
  const { msg, tutor: tutorParam, lang: langParam, preview: previewParam } = await searchParams;
  // The Principal and Teachers only listen, from "Listen to a lesson" on their Tutors tab.
  const viewer = isStaffViewer(me);
  if (viewer && (previewParam !== "1" || typeof tutorParam !== "string")) redirect(`/${me.role}/tutors`);
  const supabase = await createClient();
  // The tutor picked in "Choose your tutor and language" (or, for admins, from the Tutors tab).
  const pickedId = typeof tutorParam === "string" ? tutorParam : null;
  const isPreview = (me.role === "admin" || viewer) && previewParam === "1";
  // Everything the page needs, asked for at the same time rather than one after another.
  const [found, { data }, picked, mine, { data: lessonRows }, jar, { data: progressRows }, { data: noteRows }] = await Promise.all([
    getChapter(p.chapterId),
    supabase
      .from("materials")
      .select(MATERIAL_COLUMNS)
      .eq("chapter_id", p.chapterId)
      .order("created_at", { ascending: true })
      .returns<Material[]>(),
    pickedId ? getTutor(pickedId) : null,
    myTutor(me),
    supabase
      .from("lessons")
      .select("lang, body, speech_units")
      .eq("chapter_id", p.chapterId)
      .eq("model", LESSON_TAG)
      .returns<{ lang: Lang; body: string; speech_units: boolean | null }[]>(),
    cookies(),
    // Where this student paused this tutor's lesson before (none until lesson-progress.sql has been run).
    pickedId && /^[0-9a-f-]{36}$/i.test(pickedId)
      ? supabase
          .from("lesson_progress")
          .select("lang, lesson_fp, part, seconds, durations, finished, updated_at")
          .eq("student_id", me.id)
          .eq("chapter_id", p.chapterId)
          .eq("tutor_id", pickedId)
          .returns<{ lang: Lang; lesson_fp: string; part: number; seconds: number; durations: number[]; finished: boolean; updated_at: string }[]>()
      : { data: null },
    // The student's own Comments & Suggestions and Doubts for this chapter.
    supabase
      .from("lesson_notes")
      .select("kind, body")
      .eq("user_id", me.id)
      .eq("chapter_id", p.chapterId)
      .returns<{ kind: "comment" | "doubt"; body: string }[]>(),
  ]);
  if (!found || found.subject.id !== p.subjectId) notFound();
  const { subject, chapter } = found;
  const materials = data ?? [];
  // Students only get tutors that are switched on; admins can listen to any.
  const tutor = picked && (picked.active || me.role === "admin" || viewer) ? picked : null;
  const startLang = isLang(langParam) ? langParam : undefined;
  const lastLang = jar.get(LANG_COOKIE)?.value;
  const saved = Object.fromEntries((lessonRows ?? []).map((l) => [l.lang, l.body]));
  const units = Object.fromEntries((lessonRows ?? []).map((l) => [l.lang, l.speech_units === true]));
  const notes = Object.fromEntries((noteRows ?? []).map((n) => [n.kind, n.body]));
  const here = `/learn/${subject.id}/${chapter.id}`;
  const progress: Partial<Record<Lang, SavedProgress>> = Object.fromEntries(
    (progressRows ?? []).map((r) => [
      r.lang,
      { fp: r.lesson_fp, part: r.part, seconds: r.seconds, durations: r.durations ?? [], finished: r.finished, at: new Date(r.updated_at).toISOString() },
    ]),
  );

  return (
    <>
      <main className="mx-auto max-w-3xl px-4 py-8">
        <Link href={viewer ? `/${me.role}/tutors` : `/grade/${subject.grade_id}`} className="text-sm text-brand hover:underline">
          {viewer ? "← Back to the Tutors tab" : "← All subjects and chapters"}
        </Link>
        <p className="mt-3 text-sm text-slate-500">{subject.name_en}</p>
        <p className="text-sm font-semibold uppercase text-slate-500">
          {chapterNumberLabel(chapter)}
        </p>
        <h1 className="text-2xl font-bold sm:text-3xl">{chapter.title_en}</h1>
        <p lang="te" className="mt-1 text-lg text-slate-600">{chapter.title_te}</p>
        <Notice msg={msg} />

        {!tutor && (
          <ChooseTutorAndLanguage
            chapterPath={here}
            tutors={mine.tutors}
            current={mine.tutor?.id}
            lang={isLang(lastLang) ? lastLang : "en"}
          />
        )}
        {tutor && (
          <TutorLesson
            key={tutor.id}
            chapterId={chapter.id}
            tutor={{ id: tutor.id, name: tutor.name, name_te: tutor.name_te, name_hi: tutor.name_hi, avatar: tutor.avatar, gender: tutor.gender }}
            saved={saved}
            ready={{ ai: setup.ai && setup.storage, voice: setup.voice && setup.storage }}
            hasMaterials={materials.length > 0}
            backHref={here}
            initialLang={startLang}
            preview={isPreview}
            previewHref={viewer ? `/${me.role}/tutors` : "/admin/tutors"}
            listenOnly={viewer}
            progress={progress}
            studentName={me.name}
            units={units}
            notes={notes}
          />
        )}
        {admin && (lessonRows ?? []).length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span>Admin: uploaded new files? Have the tutor write the lesson again:</span>
            {(lessonRows ?? []).map((l) => (
              <form key={l.lang} action={rewriteLesson}>
                <input type="hidden" name="chapter_id" value={chapter.id} />
                <input type="hidden" name="lang" value={l.lang} />
                <input type="hidden" name="back" value={here} />
                <SubmitButton pendingText="Clearing…" className="rounded-full border border-slate-300 px-3 py-1 font-semibold hover:bg-slate-50">
                  Rewrite {LANG_NAME_EN[l.lang]}
                </SubmitButton>
              </form>
            ))}
          </div>
        )}

        <h2 className="mt-8 mb-3 text-lg font-semibold">Study materials</h2>
        {!materials.length ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-slate-600">
            Your teachers haven&apos;t added files for this chapter yet. Please check back soon.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {materials.map((m) => (
              <li key={m.id}>
                <a href={`/materials/${m.id}`} target="_blank" rel="noopener" className="flex items-center gap-4 p-4 hover:bg-slate-50">
                  <span aria-hidden className="text-3xl">{fileIcon(m.file_name)}</span>
                  <span className="mr-auto min-w-0">
                    <span className="block break-words font-medium">{m.title}</span>
                    <span className="block text-sm text-slate-500">{fileSize(m.file_size)}</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white">Open</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
