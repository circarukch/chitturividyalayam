"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Lang } from "@/data/curriculum";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { Markdown } from "./Markdown";

type Status = "loading" | "streaming" | "done" | "error";
type Block = {
  id: number;
  kind: "simpler" | "answer";
  question?: string;
  text: string;
  status: Status;
  error?: string;
};

export type ExplainerText = Pick<
  Dictionary,
  | "explainTitle"
  | "explainLoading"
  | "explainSimpler"
  | "simplerTitle"
  | "askQuestion"
  | "askPlaceholder"
  | "send"
  | "yourQuestion"
  | "retry"
  | "errLogin"
  | "errLimit"
  | "errBusy"
  | "errFailed"
  | "errNotConfigured"
  | "errRefusal"
>;

const ERROR_MARK = /\n*\[\[error:([a-z-]+)\]\]\s*$/;

function errorText(code: string, t: ExplainerText) {
  switch (code) {
    case "login-required":
      return t.errLogin;
    case "daily-limit":
      return t.errLimit;
    case "busy":
      return t.errBusy;
    case "ai-not-configured":
      return t.errNotConfigured;
    case "refusal":
      return t.errRefusal;
    default:
      return t.errFailed;
  }
}

/** Calls the explain endpoint and reports text as it streams in. */
async function requestExplanation(
  payload: Record<string, string>,
  onText: (text: string) => void,
  signal: AbortSignal,
): Promise<{ text: string; error?: string }> {
  const res = await fetch("/api/explain", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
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
  const match = text.match(ERROR_MARK);
  return match ? { text: text.replace(ERROR_MARK, ""), error: match[1] } : { text };
}

export function Explainer({
  subject,
  chapter,
  lang,
  t,
}: {
  subject: string;
  chapter: string;
  lang: Lang;
  t: ExplainerText;
}) {
  const [main, setMain] = useState("");
  const [status, setStatus] = useState<Status>("loading");
  const [mainError, setMainError] = useState<string>();
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [question, setQuestion] = useState("");
  const nextId = useRef(1);
  const controllers = useRef<AbortController[]>([]);

  const loadMain = useCallback(
    (signal: AbortSignal) =>
      requestExplanation(
        { subject, chapter, lang, mode: "full" },
        (text) => {
          setMain(text);
          setStatus("streaming");
        },
        signal,
      ).then(
        (result) => {
          setMain(result.text);
          setStatus(result.error ? "error" : "done");
          setMainError(result.error);
        },
        () => {
          if (!signal.aborted) {
            setStatus("error");
            setMainError("failed");
          }
        },
      ),
    [subject, chapter, lang],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadMain(controller.signal);
    return () => controller.abort();
  }, [loadMain]);

  useEffect(() => {
    const list = controllers.current;
    return () => list.forEach((c) => c.abort());
  }, []);

  const retryMain = () => {
    setStatus("loading");
    setMain("");
    setMainError(undefined);
    void loadMain(new AbortController().signal);
  };

  const addBlock = async (kind: Block["kind"], q?: string) => {
    const id = nextId.current++;
    const controller = new AbortController();
    controllers.current.push(controller);
    const update = (patch: Partial<Block>) =>
      setBlocks((list) => list.map((b) => (b.id === id ? { ...b, ...patch } : b)));
    setBlocks((list) => [...list, { id, kind, question: q, text: "", status: "loading" }]);

    try {
      const result = await requestExplanation(
        {
          subject,
          chapter,
          lang,
          mode: kind === "simpler" ? "simpler" : "followup",
          previous: main,
          ...(q ? { question: q } : {}),
        },
        (text) => update({ text, status: "streaming" }),
        controller.signal,
      );
      update({ text: result.text, status: result.error ? "error" : "done", error: result.error });
    } catch {
      if (!controller.signal.aborted) update({ status: "error", error: "failed" });
    }
  };

  const onAsk = (e: FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setQuestion("");
    void addBlock("answer", q);
  };

  const busy = status !== "done" || blocks.some((b) => b.status === "loading" || b.status === "streaming");

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7" aria-live="polite" aria-busy={status !== "done"}>
        <h2 className="text-lg font-semibold">💡 {t.explainTitle}</h2>
        {status === "loading" && <Loading text={t.explainLoading} />}
        {main && <Markdown>{main}</Markdown>}
        {status === "streaming" && <Cursor />}
        {status === "error" && (
          <ErrorBox text={errorText(mainError ?? "failed", t)} retry={t.retry} onRetry={retryMain} />
        )}
      </section>

      {blocks.map((b) => (
        <section key={b.id} className="rounded-2xl border border-brand-light bg-white p-5 sm:p-7" aria-live="polite">
          {b.kind === "simpler" ? (
            <h3 className="font-semibold text-brand-dark">🪜 {t.simplerTitle}</h3>
          ) : (
            <p className="rounded-xl bg-slate-100 px-4 py-2 text-sm">
              <span className="font-semibold">{t.yourQuestion}:</span> {b.question}
            </p>
          )}
          {b.status === "loading" && <Loading text={t.explainLoading} />}
          {b.text && <Markdown>{b.text}</Markdown>}
          {b.status === "streaming" && <Cursor />}
          {b.status === "error" && <ErrorBox text={errorText(b.error ?? "failed", t)} />}
        </section>
      ))}

      {status === "done" && (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <button
            type="button"
            onClick={() => void addBlock("simpler")}
            disabled={busy}
            className="w-full rounded-full border border-brand px-5 py-3 font-semibold text-brand hover:bg-brand-light disabled:opacity-50 sm:w-auto"
          >
            🪜 {t.explainSimpler}
          </button>
          <form onSubmit={onAsk} className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="ask">{t.askQuestion}</label>
            <input
              id="ask"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              maxLength={1000}
              placeholder={t.askPlaceholder}
              lang={lang}
              className="min-h-12 flex-1 rounded-xl border border-slate-300 px-4 text-base focus:border-brand focus:outline-none"
            />
            <button
              disabled={busy || !question.trim()}
              className="min-h-12 rounded-full bg-brand px-6 font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              {t.send}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}

function Loading({ text }: { text: string }) {
  return (
    <p className="mt-3 flex items-center gap-3 text-slate-600">
      <span className="size-5 animate-spin rounded-full border-2 border-brand border-t-transparent" aria-hidden />
      {text}
    </p>
  );
}

function Cursor() {
  return <span className="inline-block h-5 w-2 animate-pulse bg-brand align-middle" aria-hidden />;
}

function ErrorBox({ text, retry, onRetry }: { text: string; retry?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="mt-3 rounded-xl bg-amber-50 p-4 text-amber-900">
      <p>{text}</p>
      {onRetry && retry && (
        <button type="button" onClick={onRetry} className="mt-2 font-semibold underline">
          {retry}
        </button>
      )}
    </div>
  );
}
