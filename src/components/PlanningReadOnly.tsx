import { Markdown } from "./Markdown";

/**
 * The Tutor Protocol discussion and agreed plan, for the Principal and Teachers: the same two boxes the admins
 * see, to read only (no message box, no Save).
 */
export function PlanningReadOnly({
  messages,
  plan,
  planSavedAt,
}: {
  messages: { role: "admin" | "tutor"; body: string }[];
  plan: string;
  planSavedAt: string | null;
}) {
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-4 sm:p-5">
          <h2 className="text-lg font-semibold">Discussion with the tutor</h2>
          <p className="mt-1 text-sm text-slate-600">What the admins and the AI tutor said while planning.</p>
        </div>
        <div className="max-h-[60vh] min-h-32 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {!messages.length && <p className="text-sm text-slate-500">No discussion yet.</p>}
          {messages.map((m, i) =>
            m.role === "admin" ? (
              <div key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-brand px-4 py-2 text-white">
                <p className="mb-1 text-xs font-semibold uppercase text-white/80">Admin</p>
                {m.body}
              </div>
            ) : (
              <div key={i} className="max-w-[95%] rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-2">
                <p className="mb-1 text-xs font-semibold uppercase text-slate-500">AI tutor</p>
                <Markdown>{m.body}</Markdown>
              </div>
            ),
          )}
        </div>
      </section>
      <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-lg font-semibold">Agreed teaching plan</h2>
        <p className="mt-1 text-sm text-slate-600">
          {plan ? `The tutor follows this whenever it writes a lesson${planSavedAt ? `. Saved ${planSavedAt}.` : "."}` : "No plan saved yet."}
        </p>
        {plan && (
          <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm">
            <Markdown>{plan}</Markdown>
          </div>
        )}
      </section>
    </div>
  );
}
