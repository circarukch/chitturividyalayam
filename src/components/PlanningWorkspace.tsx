"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Markdown } from "./Markdown";
import { SubmitButton } from "./SubmitButton";
import { savePlan, clearDiscussion } from "@/app/actions/planning";

type Msg = { role: "admin" | "tutor"; body: string; failed?: string };

const ERROR_MARK = /\n*\[\[error:([a-z-]+)\]\]\s*$/;

function problem(code: string) {
  switch (code) {
    case "not-configured":
      return "The AI tutor isn't set up on this website yet.";
    case "busy":
      return "The tutor is busy right now. Please wait a minute and try again.";
    case "unavailable":
      return "The school's AI account needs attention (for example, credit has run out). See the Tutors tab.";
    case "nothing-to-draft":
      return "Talk with the tutor first, then ask it to write up the plan.";
    case "login-required":
      return "Your login has ended. Please log in again.";
    default:
      return "Something went wrong. Please try again.";
  }
}

async function stream(payload: object, onText: (t: string) => void): Promise<{ text: string; error?: string }> {
  const res = await fetch("/api/planning", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  if (!res.ok || !res.body) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return { text: "", error: data.error ?? "failed" };
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    onText(text.replace(ERROR_MARK, ""));
  }
  text += decoder.decode();
  const m = text.match(ERROR_MARK);
  return m ? { text: text.replace(ERROR_MARK, ""), error: m[1] } : { text };
}

/** Ready-made openers, so the admin doesn't have to think of how to start. */
const STARTERS: Record<"chapter" | "subject" | "all", string[]> = {
  chapter: [
    "How have you planned to explain this chapter?",
    "How would you break this chapter into smaller parts?",
    "Where will the short breaks fall, and how long is each part?",
    "What do students usually find hard here, and how will you handle it?",
  ],
  subject: [
    "How do you plan to teach this subject across its chapters?",
    "How should you break a big chapter or unit of this subject into parts?",
    "What examples from students' everyday life suit this subject best?",
  ],
  all: [
    "What is your usual way of explaining a chapter?",
    "What rules should we agree for breaking up a big chapter or unit?",
    "How long should each part be before a short break?",
  ],
};

export function PlanningWorkspace({
  target,
  kind,
  scopeName,
  messages: initial,
  plan: savedPlan,
  planSavedAt,
  aiReady,
}: {
  target: string;
  kind: "chapter" | "subject" | "all";
  scopeName: string;
  messages: Msg[];
  plan: string;
  planSavedAt: string | null;
  aiReady: boolean;
}) {
  const [messages, setMessages] = useState<Msg[]>(initial);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState(savedPlan);
  const [planBusy, setPlanBusy] = useState(false);
  const [planError, setPlanError] = useState<string>();
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setBusy(true);
    setDraft("");
    const at = messages.length + 1;
    setMessages((m) => [...m, { role: "admin", body: message }, { role: "tutor", body: "" }]);
    const update = (patch: Partial<Msg>) => setMessages((m) => m.map((x, i) => (i === at ? { ...x, ...patch } : x)));
    const r = await stream({ target, mode: "chat", message }, (t) => update({ body: t })).catch(() => ({ text: "", error: "failed" }));
    update({ body: r.text, failed: r.error });
    setBusy(false);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(draft);
  }

  async function writeUp() {
    setPlanBusy(true);
    setPlanError(undefined);
    const before = plan;
    const r = await stream({ target, mode: "draft", plan: before }, (t) => setPlan(t)).catch(() => ({ text: "", error: "failed" }));
    if (r.error) {
      setPlanError(problem(r.error));
      if (!r.text) setPlan(before);
    } else setPlan(r.text);
    setPlanBusy(false);
  }

  const changed = plan.trim() !== savedPlan.trim();

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-4 sm:p-5">
          <h2 className="text-lg font-semibold">Discussion with the tutor</h2>
          <p className="mt-1 text-sm text-slate-600">
            Only admins see this page. Ask how the tutor plans to teach {scopeName}, suggest changes, and agree on a way of teaching.
          </p>
        </div>
        <div ref={list} className="max-h-[60vh] min-h-48 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {!messages.length && <p className="text-sm text-slate-500">No discussion yet. Pick a question below, or write your own.</p>}
          {messages.map((m, i) =>
            m.role === "admin" ? (
              <div key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-brand px-4 py-2 text-white">
                {m.body}
              </div>
            ) : (
              <div key={i} className="max-w-[95%] rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-2">
                <p className="mb-1 text-xs font-semibold uppercase text-slate-500">AI tutor</p>
                {m.body ? <Markdown>{m.body}</Markdown> : !m.failed && <p className="animate-pulse text-slate-500">The tutor is thinking…</p>}
                {m.failed && <p className="text-sm text-red-700">{problem(m.failed)}</p>}
              </div>
            ),
          )}
        </div>
        <div className="border-t border-slate-200 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap gap-2">
            {STARTERS[kind].map((q) => (
              <button
                key={q}
                type="button"
                disabled={busy || !aiReady}
                onClick={() => void send(q)}
                className="rounded-full border border-slate-300 px-3 py-1.5 text-left text-sm hover:bg-slate-50 disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
          <form onSubmit={onSubmit} className="flex items-end gap-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                  e.preventDefault();
                  void send(draft);
                }
              }}
              rows={2}
              maxLength={4000}
              disabled={!aiReady}
              placeholder="Write to the tutor, for example: split this chapter into four parts of about five minutes each"
              className="min-w-0 flex-1 resize-y rounded-2xl border border-slate-300 bg-white px-4 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
            <button
              type="submit"
              disabled={busy || !draft.trim() || !aiReady}
              className="h-11 shrink-0 rounded-full bg-brand px-5 font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              Send
            </button>
          </form>
          {!aiReady && <p className="mt-2 text-sm text-red-700">{problem("not-configured")}</p>}
          {messages.length > 0 && (
            <form action={clearDiscussion} className="mt-3">
              <input type="hidden" name="target" value={target} />
              <SubmitButton
                pendingText="Clearing…"
                confirm="Press again to clear the discussion"
                className="text-sm font-semibold text-slate-600 underline"
              >
                Clear this discussion
              </SubmitButton>
            </form>
          )}
        </div>
      </section>

      <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-lg font-semibold">Agreed teaching plan</h2>
        <p className="mt-1 text-sm text-slate-600">
          The tutor follows this plan whenever it writes a lesson for {scopeName}, in every language. Have the tutor write it up from your discussion,
          check and edit it, then save.
        </p>
        <button
          type="button"
          onClick={() => void writeUp()}
          disabled={planBusy || busy || !messages.length || !aiReady}
          className="mt-3 rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
        >
          {planBusy ? "The tutor is writing it up…" : "Write it up from our discussion"}
        </button>
        {planError && <p className="mt-2 text-sm text-red-700">{planError}</p>}
        <form action={savePlan} className="mt-3">
          <input type="hidden" name="target" value={target} />
          <textarea
            name="plan"
            value={plan}
            onChange={(e) => setPlan(e.target.value)}
            rows={16}
            maxLength={20000}
            readOnly={planBusy}
            placeholder="No plan saved yet. The tutor teaches in its usual way until you save one."
            className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
          />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <SubmitButton
              pendingText="Saving…"
              disabled={planBusy || !changed}
              className="rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              Save the plan
            </SubmitButton>
            {changed && (
              <button type="button" onClick={() => setPlan(savedPlan)} className="text-sm font-semibold text-slate-600 underline">
                Undo changes
              </button>
            )}
            <span className="text-xs text-slate-500">
              {changed ? "Not saved yet" : planSavedAt ? `Saved ${planSavedAt}` : ""}
            </span>
          </div>
        </form>
      </section>
    </div>
  );
}
