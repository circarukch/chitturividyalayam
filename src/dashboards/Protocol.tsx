import Link from "next/link";
import { rewriteLesson } from "@/app/actions/tutors";
import { Notice } from "@/components/admin-ui";
import { PlanningWorkspace } from "@/components/PlanningWorkspace";
import { PlanningReadOnly } from "@/components/PlanningReadOnly";
import { requireDashboard, type DashMode, type SearchParams } from "@/lib/dashboard";
import { SubmitButton } from "@/components/SubmitButton";
import { LESSON_TAG } from "@/lib/ai/client";
import { chapterNumberLabel } from "@/lib/chapter-label";
import { getCurriculum } from "@/lib/curriculum";
import { targetName } from "@/lib/planning-context";
import { createClient } from "@/lib/supabase/server";
import { parseTarget, targetKey, type PlanTarget } from "@/lib/teaching-plans";
import { tutorReady } from "@/lib/tutor-server";
import { LANG_NAME_EN, type Lang } from "@/lib/tutors";

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso));

type NoteRow = {
  kind: "comment" | "doubt";
  body: string;
  updated_at: string;
  chapter_id: string;
  student: { student_name: string | null; full_name: string | null; email: string } | null;
};

export async function Protocol({ mode, searchParams }: { mode: DashMode; searchParams: SearchParams }) {
  const { base, readOnly } = await requireDashboard(mode);
  const { target: raw, msg } = await searchParams;
  const target: PlanTarget = parseTarget(raw) ?? { kind: "all" };
  const key = targetKey(target);
  const supabase = await createClient();
  const curriculum = await getCurriculum();

  const chapterIds =
    target.kind === "chapter"
      ? [target.id]
      : target.kind === "subject"
        ? curriculum.flatMap((g) => g.subjects.filter((s) => s.id === target.id).flatMap((s) => s.chapters.map((c) => c.id)))
        : null;

  const [scopeName, planRes, messagesRes, allPlansRes, lessonsRes, notesRes] = await Promise.all([
    targetName(target),
    supabase.from("teaching_plans").select("plan, updated_at").eq("target", key).maybeSingle<{ plan: string; updated_at: string }>(),
    supabase
      .from("planning_messages")
      .select("role, body")
      .eq("target", key)
      .order("id", { ascending: true })
      .limit(200)
      .returns<{ role: "admin" | "tutor"; body: string }[]>(),
    supabase.from("teaching_plans").select("target, updated_at").neq("plan", "").returns<{ target: string; updated_at: string }[]>(),
    target.kind === "chapter"
      ? supabase
          .from("lessons")
          .select("lang, created_at")
          .eq("chapter_id", target.id)
          .eq("model", LESSON_TAG)
          .returns<{ lang: Lang; created_at: string }[]>()
      : Promise.resolve({ data: null, error: null }),
    (() => {
      let q = supabase
        .from("lesson_notes")
        .select("kind, body, updated_at, chapter_id, student:profiles(student_name, full_name, email)")
        .neq("body", "")
        .order("updated_at", { ascending: false })
        .limit(100);
      if (chapterIds) q = q.in("chapter_id", chapterIds.length ? chapterIds : ["00000000-0000-0000-0000-000000000000"]);
      return q.returns<NoteRow[]>();
    })(),
  ]);

  const tablesMissing = Boolean(planRes.error && messagesRes.error);
  const plan = planRes.data;
  const chapterTitle = new Map(
    curriculum.flatMap((g) => g.subjects.flatMap((s) => s.chapters.map((c) => [c.id, `${s.name_en}, ${chapterNumberLabel(c)}: ${c.title_en}`] as const))),
  );
  const nameOf = (k: string) => {
    if (k === "all") return "Every lesson";
    const [kind, id] = k.split(":");
    if (kind === "chapter") return chapterTitle.get(id) ?? "A chapter";
    for (const g of curriculum) for (const s of g.subjects) if (s.id === id) return `${g.name} ${s.name_en} (all chapters)`;
    return "A subject";
  };
  const savedPlans = (allPlansRes.data ?? []).sort((a, b) => (a.target === "all" ? -1 : b.target === "all" ? 1 : nameOf(a.target).localeCompare(nameOf(b.target))));
  const notes = notesRes.data ?? [];
  const here = `${base}/protocol?target=${encodeURIComponent(key)}`;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold">Tutor Protocol</h1>
      <p className="mt-1 max-w-3xl text-slate-600">
        {readOnly
          ? "Where the admins and the AI tutor agree how each chapter or subject is taught, and how a big chapter or unit is broken into parts. The tutor follows saved plans whenever it writes a lesson."
          : "A private space for admins and the AI tutor. Ask the tutor how it plans to explain a chapter or subject, agree how to break a big chapter or unit into parts, and save the plan. The tutor follows saved plans whenever it writes a lesson."}
      </p>
      <Notice msg={msg} />

      {tablesMissing && (
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
          This page needs the planning SQL (planning-breaks-notes.sql) to be run in Supabase first.
        </p>
      )}

      <form method="get" className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <label className="min-w-0 flex-1">
          <span className="mb-1 block text-sm font-medium">{readOnly ? "Which plan do you want to see?" : "What do you want to plan?"}</span>
          <select
            name="target"
            defaultValue={key}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
          >
            <option value="all">Every lesson (the tutor&apos;s general way of teaching)</option>
            {curriculum.map((g) =>
              g.subjects.map((s) => (
                <optgroup key={s.id} label={`${g.name} ${s.name_en}`}>
                  <option value={`subject:${s.id}`}>{`${s.name_en}: all chapters`}</option>
                  {s.chapters.map((c) => (
                    <option key={c.id} value={`chapter:${c.id}`}>
                      {`${chapterNumberLabel(c)}: ${c.title_en}`}
                    </option>
                  ))}
                </optgroup>
              )),
            )}
          </select>
        </label>
        <button type="submit" className="rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark">
          Open
        </button>
      </form>

      {savedPlans.length > 0 && (
        <p className="mt-3 text-sm text-slate-600">
          Saved plans:{" "}
          {savedPlans.map((p, i) => (
            <span key={p.target}>
              {i > 0 && ", "}
              <Link href={`${base}/protocol?target=${encodeURIComponent(p.target)}`} className={`underline ${p.target === key ? "font-semibold text-brand" : ""}`}>
                {nameOf(p.target)}
              </Link>
            </span>
          ))}
        </p>
      )}

      <h2 className="mt-6 text-xl font-semibold">{scopeName ? scopeName.charAt(0).toUpperCase() + scopeName.slice(1) : "Not found"}</h2>
      {target.kind !== "all" && (
        <p className="text-sm text-slate-500">
          The plan for every lesson{target.kind === "chapter" ? " and the plan for its subject" : ""} also apply here. Where they differ, the more
          specific plan wins.
        </p>
      )}

      {scopeName && readOnly && (
        <PlanningReadOnly messages={messagesRes.data ?? []} plan={plan?.plan ?? ""} planSavedAt={plan?.updated_at ? when(plan.updated_at) : null} />
      )}
      {scopeName && !readOnly && (
        <PlanningWorkspace
          key={key}
          target={key}
          kind={target.kind}
          scopeName={scopeName}
          messages={messagesRes.data ?? []}
          plan={plan?.plan ?? ""}
          planSavedAt={plan?.updated_at ? when(plan.updated_at) : null}
          aiReady={tutorReady}
        />
      )}

      {target.kind === "chapter" && (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="text-lg font-semibold">This chapter&apos;s lessons</h2>
          {!lessonsRes.data?.length ? (
            <p className="mt-1 text-sm text-slate-600">No lesson has been written yet. The first one written will follow the saved plan.</p>
          ) : (
            <>
              <p className="mt-1 text-sm text-slate-600">
                Lessons already written stay as they are, so students can carry on where they stopped. To use a new plan, have the tutor write the
                lesson again: it is written the next time someone opens it, or when {readOnly ? "an admin prepares" : "you prepare"} it on the Tutors tab.
              </p>
              <ul className="mt-3 divide-y divide-slate-200">
                {lessonsRes.data.map((l) => {
                  const older = plan?.updated_at && new Date(l.created_at) < new Date(plan.updated_at);
                  return (
                    <li key={l.lang} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                      <span className="w-20 font-semibold">{LANG_NAME_EN[l.lang]}</span>
                      <span className="mr-auto text-slate-600">
                        Written {when(l.created_at)}
                        {older ? ", before the plan was last saved" : plan?.plan ? ", follows the saved plan" : ""}
                      </span>
                      {!readOnly && (
                      <form action={rewriteLesson}>
                        <input type="hidden" name="chapter_id" value={target.id} />
                        <input type="hidden" name="lang" value={l.lang} />
                        <input type="hidden" name="back" value={here} />
                        <SubmitButton
                          pendingText="Clearing…"
                          confirm="Press again: students start this lesson from the beginning"
                          className="rounded-full border border-slate-300 px-3 py-1 font-semibold hover:bg-slate-50"
                        >
                          Rewrite {LANG_NAME_EN[l.lang]}
                        </SubmitButton>
                      </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      )}

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-lg font-semibold">What students wrote</h2>
        <p className="mt-1 text-sm text-slate-600">
          The Comments &amp; Suggestions and Doubts students write on lesson pages
          {target.kind === "all" ? " (newest 100, every chapter)" : target.kind === "subject" ? " for this subject" : " for this chapter"}. The tutor
          reads these too (without names) when {readOnly ? "the admins plan" : "you plan"} with it.
        </p>
        {!notes.length ? (
          <p className="mt-3 text-sm text-slate-500">Nothing yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-200">
            {notes.map((n, i) => (
              <li key={i} className="py-3">
                <p className="flex flex-wrap gap-x-3 text-xs text-slate-500">
                  <span className={`font-semibold uppercase ${n.kind === "doubt" ? "text-accent-dark" : "text-brand"}`}>
                    {n.kind === "doubt" ? "Doubt" : "Comment or suggestion"}
                  </span>
                  <span>{n.student?.student_name || n.student?.full_name || n.student?.email || "A student"}</span>
                  {target.kind !== "chapter" && <span>{chapterTitle.get(n.chapter_id)}</span>}
                  <span>{when(n.updated_at)}</span>
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm">{n.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
