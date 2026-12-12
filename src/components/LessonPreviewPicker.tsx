"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { chapterNumberLabel } from "@/lib/chapter-label";
import { LANG_LABEL, LANG_NAME_EN, LANGS, type Lang } from "@/lib/tutors";
import { Field, input, primaryBtn } from "./admin-ui";

export type PickerGrade = {
  id: string;
  label: string;
  subjects: { id: string; name: string; chapters: { id: string; part: number | null; number: number; title: string; ready: Lang[] }[] }[];
};
export type PickerTutor = { id: string; name: string; avatar: string; active: boolean };

/** Admins choose any chapter, tutor and language, and open the lesson exactly as a student hears it. */
export function LessonPreviewPicker({ grades, tutors }: { grades: PickerGrade[]; tutors: PickerTutor[] }) {
  const router = useRouter();
  const [gradeId, setGradeId] = useState(grades[0]?.id ?? "");
  const grade = grades.find((g) => g.id === gradeId);
  const [subjectId, setSubjectId] = useState(grade?.subjects[0]?.id ?? "");
  const subject = grade?.subjects.find((s) => s.id === subjectId);
  const [chapterId, setChapterId] = useState(subject?.chapters[0]?.id ?? "");
  const chapter = subject?.chapters.find((c) => c.id === chapterId);
  const [tutorId, setTutorId] = useState(tutors[0]?.id ?? "");
  const [lang, setLang] = useState<Lang>("en");

  function pickGrade(id: string) {
    const g = grades.find((x) => x.id === id);
    setGradeId(id);
    setSubjectId(g?.subjects[0]?.id ?? "");
    setChapterId(g?.subjects[0]?.chapters[0]?.id ?? "");
  }
  function pickSubject(id: string) {
    setSubjectId(id);
    setChapterId(grade?.subjects.find((s) => s.id === id)?.chapters[0]?.id ?? "");
  }

  if (!tutors.length) return <p className="text-sm text-slate-600">Add a tutor below first.</p>;
  if (!grades.some((g) => g.subjects.some((s) => s.chapters.length)))
    return <p className="text-sm text-slate-600">Add chapters in Subjects &amp; Chapters first.</p>;

  return (
    <form
      className="grid gap-3 sm:grid-cols-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (subject && chapter) router.push(`/learn/${subject.id}/${chapter.id}?tutor=${tutorId}&lang=${lang}&preview=1`);
      }}
    >
      <Field label="Grade" className="sm:col-span-2">
        <select value={gradeId} onChange={(e) => pickGrade(e.target.value)} className={input}>
          {grades.map((g) => (
            <option key={g.id} value={g.id}>{g.label}</option>
          ))}
        </select>
      </Field>
      <Field label="Subject" className="sm:col-span-2">
        <select value={subjectId} onChange={(e) => pickSubject(e.target.value)} className={input}>
          {grade?.subjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </Field>
      <Field label="Tutor" className="sm:col-span-2">
        <select value={tutorId} onChange={(e) => setTutorId(e.target.value)} className={input}>
          {tutors.map((t) => (
            <option key={t.id} value={t.id}>
              {t.avatar} {t.name}{t.active ? "" : " (hidden from students)"}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Chapter" className="sm:col-span-4">
        <select value={chapterId} onChange={(e) => setChapterId(e.target.value)} className={input}>
          {subject?.chapters.map((c) => (
            <option key={c.id} value={c.id}>
              {chapterNumberLabel(c)}: {c.title}
              {c.ready.length ? ` ✓ lesson ready (${c.ready.map((l) => LANG_NAME_EN[l]).join(", ")})` : ""}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Language" className="sm:col-span-2">
        <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} className={input}>
          {LANGS.map((l) => (
            <option key={l} value={l}>{LANG_NAME_EN[l]}{l === "en" ? "" : ` (${LANG_LABEL[l]})`}</option>
          ))}
        </select>
      </Field>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-6">
        <button disabled={!chapter} className={`${primaryBtn} disabled:opacity-60`}>Open the lesson</button>
        {chapter && (
          <span className="text-sm text-slate-600">
            {chapter.ready.includes(lang)
              ? "This lesson is already written, so it opens straight away."
              : "This lesson hasn't been written yet. Press Start on the next page and the tutor writes it (about a minute, paid once)."}
          </span>
        )}
      </div>
    </form>
  );
}
