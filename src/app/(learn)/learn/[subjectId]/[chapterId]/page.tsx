import { SubmitButton } from "@/components/SubmitButton";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice } from "@/components/admin-ui";
import { chapterNumberLabel } from "@/lib/chapter-label";
import { getChapter } from "@/lib/curriculum";
import { canLearn } from "@/lib/access";
import { fileIcon, fileSize, MATERIAL_COLUMNS, type Material } from "@/lib/materials";
import { createClient, requireProfile } from "@/lib/supabase/server";
import { rewriteLesson } from "@/app/actions/tutors";
import { LESSON_TAG } from "@/lib/ai/client";
import { TutorLesson } from "@/components/TutorLesson";
import { getTutor, myTutor, setup } from "@/lib/tutor-server";
import { isLang, LANG_NAME_EN, type Lang } from "@/lib/tutors";

export async function generateMetadata({ params }: PageProps<"/learn/[subjectId]/[chapterId]">): Promise<Metadata> {
  return { title: (await getChapter((await params).chapterId))?.chapter.title_en ?? "Chapter" };
}

export default async function ChapterPage({ params, searchParams }: PageProps<"/learn/[subjectId]/[chapterId]">) {
  const me = await requireProfile(canLearn);
  const p = await params;
  const { msg, tutor: tutorParam, lang: langParam } = await searchParams;
  const supabase = await createClient();
  // Admins can open any tutor (from the Tutors tab) without changing their own choice.
  const previewId = me.role === "admin" && typeof tutorParam === "string" ? tutorParam : null;
  // Everything the page needs, asked for at the same time rather than one after another.
  const [found, { data }, preview, mine, { data: lessonRows }] = await Promise.all([
    getChapter(p.chapterId),
    supabase
      .from("materials")
      .select(MATERIAL_COLUMNS)
      .eq("chapter_id", p.chapterId)
      .order("created_at", { ascending: true })
      .returns<Material[]>(),
    previewId ? getTutor(previewId) : null,
    myTutor(me),
    supabase
      .from("lessons")
      .select("lang, body")
      .eq("chapter_id", p.chapterId)
      .eq("model", LESSON_TAG)
      .returns<{ lang: Lang; body: string }[]>(),
  ]);
  if (!found || found.subject.id !== p.subjectId) notFound();
  const { subject, chapter } = found;
  const materials = data ?? [];
  const tutor = preview ?? mine.tutor;
  const startLang = isLang(langParam) ? langParam : undefined;
  const saved = Object.fromEntries((lessonRows ?? []).map((l) => [l.lang, l.body]));
  const here = `/learn/${subject.id}/${chapter.id}`;

  return (
    <>
      <main className="mx-auto max-w-3xl px-4 py-8">
        <Link href={`/learn/${subject.id}`} className="text-sm text-brand hover:underline">
          ← {subject.name_en}
        </Link>
        <p className="mt-3 text-sm font-semibold uppercase text-slate-500">
          {chapterNumberLabel(chapter)}
        </p>
        <h1 className="text-2xl font-bold sm:text-3xl">{chapter.title_en}</h1>
        <p lang="te" className="mt-1 text-lg text-slate-600">{chapter.title_te}</p>
        <Notice msg={msg} />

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
            preview={Boolean(preview)}
          />
        )}
        {me.role === "admin" && (lessonRows ?? []).length > 0 && (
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
