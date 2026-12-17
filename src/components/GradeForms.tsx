import { requestGrade, setMyGrade } from "@/app/actions/grades";
import { SubmitButton } from "@/components/SubmitButton";
import { PreviewOff } from "@/components/PreviewBanner";
import type { Grade } from "@/lib/curriculum";
import { STATUS_LABEL, type GradeAccess } from "@/lib/grade-access";

const select = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base focus:border-brand focus:outline-none";
const button = "whitespace-nowrap rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark";

const dateFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });

/** A student who hasn't said which grade they're in picks it (once; after that the school changes it). */
export function PickCurrentGrade({ grades, back, preview }: { grades: Grade[]; back: string; preview?: boolean }) {
  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-semibold">Which grade are you in now?</h2>
      <p lang="te" className="text-slate-600">మీరు ఇప్పుడు ఏ తరగతిలో ఉన్నారు?</p>
      <p className="mt-2 text-sm text-slate-600">
        You will see your own grade&rsquo;s subjects. If you want to study another grade too, you can ask the school after this.
        Only the school can change your grade later, so please choose carefully.
      </p>
      {preview ? (
        <PreviewOff>The student chooses their grade here. Switched off in the admin preview.</PreviewOff>
      ) : (
        <form action={setMyGrade} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <input type="hidden" name="back" value={back} />
          <label className="block w-full sm:max-w-xs">
            <span className="mb-1 block text-sm font-semibold">Current grade</span>
            <select name="grade_id" required defaultValue="" className={select}>
              <option value="" disabled>Choose your grade</option>
              {grades.map((g) => (
                <option key={g.id} value={g.id}>{g.name}{g.board ? ` (${g.board})` : ""}</option>
              ))}
            </select>
          </label>
          <SubmitButton pendingText="Saving…" className={button}>Save my grade</SubmitButton>
        </form>
      )}
    </section>
  );
}

/** "Want to study another grade?": the form to ask, and the answers so far. */
export function AskForAnotherGrade({
  grades,
  access,
  back,
  preview,
  heading = "Study another grade",
  preselect,
}: {
  /** The grade to have chosen already (on that grade's own page). */
  preselect?: string;
  grades: Grade[];
  access: GradeAccess;
  back: string;
  preview?: boolean;
  heading?: string;
}) {
  const name = new Map(grades.map((g) => [g.id, g.name]));
  const waiting = new Set(access.requests.filter((r) => r.status === "pending").map((r) => r.grade_id));
  const askable = grades.filter((g) => !access.open.includes(g.id) && !waiting.has(g.id));
  const answered = access.requests.filter((r) => r.grade_id !== access.currentId && name.has(r.grade_id));
  if (!askable.length && !answered.length) return null;
  return (
    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-semibold">{heading}</h2>
      <p className="mt-1 text-sm text-slate-600">
        You see your own grade. To study another grade&rsquo;s syllabus as well, ask the school. Once they agree, it appears with
        your grade.
      </p>
      {answered.length > 0 && (
        <ul className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 text-sm">
          {answered.map((r) => (
            <li key={r.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="font-medium">{name.get(r.grade_id)}</span>
              <span
                className={
                  r.status === "approved" ? "text-green-700" : r.status === "declined" ? "text-red-700" : "text-accent-dark"
                }
              >
                {STATUS_LABEL[r.status]}
                <span className="text-slate-500">
                  {" "}· {r.status === "pending" ? "asked" : "decided"} {dateFmt.format(new Date(r.decided_at ?? r.created_at))}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {askable.length > 0 &&
        (preview ? (
          <PreviewOff>The student asks for another grade here. Switched off in the admin preview.</PreviewOff>
        ) : (
          <form action={requestGrade} className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto] sm:items-end">
            <input type="hidden" name="back" value={back} />
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">Grade</span>
              <select name="grade_id" required defaultValue={askable.some((g) => g.id === preselect) ? preselect : ""} className={select}>
                <option value="" disabled>Choose a grade</option>
                {askable.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">Why? (optional)</span>
              <input name="reason" maxLength={300} placeholder="For example: to revise last year's lessons" className={select} />
            </label>
            <SubmitButton pendingText="Sending…" className={button}>Send request</SubmitButton>
          </form>
        ))}
    </section>
  );
}
