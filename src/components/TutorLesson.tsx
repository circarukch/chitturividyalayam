"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Markdown } from "./Markdown";
import { useSpeech } from "./useSpeech";
import { Spinner } from "./PageLoading";
import { endsWithThink, pieceText, speechPieces } from "@/lib/speech";
import { isLang, LANG_CODE, LANG_LABEL, LANGS, tutorName, type Lang } from "@/lib/tutors";

export type TutorCard = { id: string; name: string; name_te: string; name_hi: string; avatar: string; gender: "female" | "male" };

type Status = "idle" | "writing" | "done" | "error";
type Answer = { id: string | null; question: string; text: string; status: Status; error?: string };

const ERROR_MARK = /\n*\[\[error:([a-z-]+)\]\]\s*$/;
const RATES = [0.8, 1, 1.2];

function errorText(code: string, tutor: string) {
  switch (code) {
    case "login-required":
      return "Your login has ended. Please log in again.";
    case "daily-limit":
      return "You've asked a lot of questions today! Please come back tomorrow for more.";
    case "not-configured":
      return `${tutor} isn't ready yet: the school is still setting up the AI tutor. Please check back soon.`;
    case "busy":
      return `${tutor} has a lot of students right now. Please wait a minute and try again.`;
    case "unavailable":
      return `${tutor} is taking a short break. Your school has been told and will fix it soon. Please try again later.`;
    case "refusal":
      return `${tutor} couldn't answer that. Please ask about this chapter.`;
    default:
      return "Something went wrong. Please try again.";
  }
}

/** Posts to a tutor endpoint and reports the text as it streams in. */
async function streamText(url: string, payload: object, onText: (t: string) => void, onHeaders?: (h: Headers) => void) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  if (!res.ok || !res.body) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return { text: "", error: data.error ?? "failed" };
  }
  onHeaders?.(res.headers);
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

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  onerror: () => void;
  start: () => void;
  stop: () => void;
};
function speechRecognition(): (new () => SpeechRec) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Browser storage, which private browsing or strict privacy settings can block. */
function readStore(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeStore(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Blocked storage: the choice still lasts through the cookie below.
  }
}

/** The lesson language is remembered on this device. */
const LANG_EVENT = "cv-lang";
const langStore = {
  subscribe(cb: () => void) {
    window.addEventListener(LANG_EVENT, cb);
    window.addEventListener("storage", cb);
    return () => {
      window.removeEventListener(LANG_EVENT, cb);
      window.removeEventListener("storage", cb);
    };
  },
  get: (): Lang => {
    const l = readStore("cv-lang");
    return isLang(l) ? l : "en";
  },
  set(l: Lang) {
    writeStore("cv-lang", l);
    // Also kept for the server, so the next chapter's "Choose the language" starts on it.
    document.cookie = `cv-lang=${l}; path=/; max-age=31536000; samesite=lax`;
    window.dispatchEvent(new Event(LANG_EVENT));
  },
};
const noSubscribe = () => () => {};

export function TutorLesson({
  chapterId,
  tutor,
  saved,
  ready,
  hasMaterials,
  backHref,
  initialLang,
  preview,
}: {
  backHref: string;
  /** Opens in this language (from a link), instead of the last one used. */
  initialLang?: Lang;
  /** An admin listening from the Tutors tab. */
  preview?: boolean;
  chapterId: string;
  tutor: TutorCard;
  saved: Partial<Record<Lang, string>>;
  ready: { ai: boolean; voice: boolean };
  hasMaterials: boolean;
}) {
  const lang = useSyncExternalStore(langStore.subscribe, langStore.get, () => "en" as Lang);
  const [lessons, setLessons] = useState(saved);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string>();
  const [rate, setRate] = useState(1);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [question, setQuestion] = useState("");
  const [listening, setListening] = useState(false);
  const canListen = useSyncExternalStore(noSubscribe, () => Boolean(speechRecognition()), () => false);
  const rec = useRef<SpeechRec | null>(null);
  const { state: speech, toggle, stop } = useSpeech(rate);

  useEffect(() => {
    if (initialLang) langStore.set(initialLang);
  }, [initialLang]);

  const name = tutorName(tutor, lang);
  const lesson = lessons[lang];
  const pieces = useMemo(() => (lesson && status !== "writing" ? speechPieces(lesson) : []), [lesson, status]);
  const lessonUrls = useMemo(
    () => pieces.map((_, i) => `/api/tutor/audio?kind=lesson&chapter=${chapterId}&lang=${lang}&tutor=${tutor.id}&part=${i}`),
    [pieces, chapterId, lang, tutor.id],
  );
  const lessonKey = `lesson:${lang}`;
  const thinkStops = useMemo(() => pieces.map(endsWithThink), [pieces]);

  function pickLang(l: Lang) {
    if (status === "writing") return;
    stop();
    langStore.set(l);
    setError(undefined);
    setStatus("idle");
  }

  async function startLesson() {
    setStatus("writing");
    setError(undefined);
    const result = await streamText("/api/tutor/lesson", { chapterId, lang }, (t) => setLessons((s) => ({ ...s, [lang]: t }))).catch(
      () => ({ text: "", error: "failed" }),
    );
    if (result.error) {
      setStatus("error");
      setError(result.error);
      if (!result.text) setLessons((s) => ({ ...s, [lang]: undefined }));
      return;
    }
    setLessons((s) => ({ ...s, [lang]: result.text }));
    setStatus("done");
  }

  async function ask(e: FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setQuestion("");
    const at = answers.length;
    setAnswers((a) => [...a, { id: null, question: q, text: "", status: "writing" }]);
    const update = (patch: Partial<Answer>) => setAnswers((a) => a.map((x, i) => (i === at ? { ...x, ...patch } : x)));
    let id: string | null = null;
    const result = await streamText(
      "/api/tutor/ask",
      { chapterId, lang, tutorId: tutor.id, question: q },
      (t) => update({ text: t }),
      (h) => {
        id = h.get("X-Question-Id");
        update({ id });
      },
    ).catch(() => ({ text: "", error: "failed" }));
    update({ text: result.text, status: result.error ? "error" : "done", error: result.error });
    if (!result.error && id && ready.voice) {
      toggle(`answer:${id}`, speechPieces(result.text).map((_, i) => `/api/tutor/audio?kind=answer&id=${id}&part=${i}`));
    }
  }

  function listen() {
    const Rec = speechRecognition();
    if (!Rec) return;
    if (listening) {
      rec.current?.stop();
      return;
    }
    stop();
    const r = new Rec();
    r.lang = LANG_CODE[lang];
    r.interimResults = true;
    const before = question ? `${question.trim()} ` : "";
    r.onresult = (ev) => {
      let said = "";
      for (let i = 0; i < ev.results.length; i++) said += ev.results[i][0].transcript;
      setQuestion(before + said);
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  }

  const lessonPlaying = speech.key === lessonKey;

  return (
    <section className="mt-8 rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-4 rounded-t-3xl bg-gradient-to-r from-brand to-logo-sky p-5 text-white">
        <span aria-hidden className="grid size-16 place-items-center rounded-full bg-white/95 text-4xl shadow">
          {tutor.avatar}
        </span>
        <div className="mr-auto min-w-0">
          <p className="text-sm text-white/80">{preview ? "Admin preview: AI tutor" : "Your AI tutor"}</p>
          <p className="text-xl font-bold" lang={lang}>
            {name}
          </p>
          <Link href={preview ? "/admin/tutors" : backHref} className="text-sm text-white/90 underline">
            {preview ? "Pick another lesson or tutor" : "Change tutor or language"}
          </Link>
        </div>
        <div role="group" aria-label="Lesson language" className="flex rounded-full bg-white/15 p-1">
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => pickLang(l)}
              aria-pressed={lang === l}
              disabled={status === "writing"}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold ${lang === l ? "bg-white text-brand-dark" : "text-white"}`}
            >
              {LANG_LABEL[l]}
            </button>
          ))}
        </div>
      </div>

      <p className="border-b border-slate-200 bg-slate-50 px-5 py-2 text-xs text-slate-600 sm:px-6">
        🤖 {name} is an AI tutor (a computer program), not a real person. AI can make mistakes, so check with your teacher if
        something seems wrong. Never share personal details like your address or phone number.{" "}
        <Link href="/safety" className="underline">
          Staying safe
        </Link>
      </p>

      <div className="p-5 sm:p-6">
        {!lesson && status !== "writing" && (
          <div className="text-center">
            <p className="text-slate-700">
              {name} will explain this whole chapter step by step{ready.voice ? ", out loud," : ""} in {LANG_LABEL[lang]}
              {hasMaterials ? ", using the study material your school uploaded." : "."}
            </p>
            <button
              type="button"
              onClick={startLesson}
              className="mt-4 rounded-full bg-accent px-6 py-3 font-semibold text-white shadow hover:bg-accent-dark"
            >
              Start the lesson with {name}
            </button>
            <p className="mt-2 text-xs text-slate-500">The first time a chapter is opened it takes a minute or two to prepare.</p>
          </div>
        )}

        {!lesson && status === "writing" && (
          <p role="status" className="flex items-center justify-center gap-3 py-6 text-center font-medium text-brand">
            <Spinner className="size-5" />
            {name} is reading the chapter and getting your lesson ready…
          </p>
        )}

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
            {errorText(error, name)}{" "}
            {status === "error" && error !== "not-configured" && error !== "unavailable" && (
              <button type="button" onClick={startLesson} className="font-semibold underline">
                Try again
              </button>
            )}
          </p>
        )}

        {lesson && (
          <>
            {ready.voice && status !== "writing" && pieces.length > 0 && (
              <div className="sticky top-0 z-10 -mx-5 mb-4 border-b border-slate-200 bg-white/95 px-5 py-3 backdrop-blur sm:-mx-6 sm:px-6">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      speech.thinking && lessonPlaying
                        ? toggle(lessonKey, lessonUrls, speech.index + 1, thinkStops)
                        : toggle(lessonKey, lessonUrls, lessonPlaying ? speech.index : 0, thinkStops)
                    }
                    className="rounded-full bg-accent px-5 py-2 font-semibold text-white hover:bg-accent-dark"
                  >
                    {lessonPlaying && speech.thinking
                      ? "Continue"
                      : lessonPlaying && speech.playing
                        ? "Pause"
                        : lessonPlaying
                          ? "Resume"
                          : `Listen to ${name}`}
                  </button>
                  <button
                    type="button"
                    aria-label="Previous part"
                    disabled={!lessonPlaying || speech.index === 0}
                    onClick={() => toggle(lessonKey, lessonUrls, speech.index - 1, thinkStops)}
                    className="rounded-full border border-slate-300 px-3 py-2 disabled:opacity-40"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    aria-label="Next part"
                    disabled={!lessonPlaying || speech.index + 1 >= pieces.length}
                    onClick={() => toggle(lessonKey, lessonUrls, speech.index + 1, thinkStops)}
                    className="rounded-full border border-slate-300 px-3 py-2 disabled:opacity-40"
                  >
                    Next
                  </button>
                  <select
                    aria-label="Speed"
                    value={rate}
                    onChange={(e) => setRate(Number(e.target.value))}
                    className="rounded-full border border-slate-300 px-2 py-2 text-sm"
                  >
                    {RATES.map((r) => (
                      <option key={r} value={r}>
                        {r === 1 ? "Normal speed" : r < 1 ? "Slower" : "Faster"}
                      </option>
                    ))}
                  </select>
                  <span className="ml-auto text-sm text-slate-500">
                    {lessonPlaying ? `Part ${speech.index + 1} of ${pieces.length}` : `${pieces.length} parts`}
                    {lessonPlaying && speech.loading && " · getting ready…"}
                  </span>
                </div>
                {lessonPlaying && speech.thinking ? (
                  <div lang={lang} className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
                    <p className="font-semibold">
                      🤔 {
                        {
                          en: "Have a think! Press Continue when you have your answer.",
                          te: "ఆలోచించండి! సమాధానం అనుకున్నాక Continue నొక్కండి.",
                          hi: "सोचिए! जवाब सोच लें तो Continue दबाइए।",
                        }[lang]
                      }
                    </p>
                    <p className="mt-1">{pieceText(pieces[speech.index]).split(/(?=Think:|ఆలోచించండి:|सोचिए:)/).pop()}</p>
                  </div>
                ) : (
                  lessonPlaying && (
                    <p lang={lang} className="mt-2 line-clamp-3 rounded-xl bg-brand-light/60 p-3 text-sm text-brand-dark">
                      {pieceText(pieces[speech.index])}
                    </p>
                  )
                )}
                {speech.error && speech.key === lessonKey && <p className="mt-2 text-sm text-red-700">{speech.error}</p>}
              </div>
            )}
            {status === "writing" && (
              <p className="mb-3 animate-pulse text-sm font-medium text-brand">✍️ {name} is preparing your lesson…</p>
            )}
            <Markdown lang={lang}>{lesson}</Markdown>
          </>
        )}

        {lesson && status !== "writing" && (
          <div className="mt-8 border-t border-slate-200 pt-6">
            <h2 className="text-lg font-semibold">Ask {name} a question</h2>
            <ul className="mt-3 space-y-4">
              {answers.map((a, i) => {
                const key = `answer:${a.id}`;
                const playing = speech.key === key;
                return (
                  <li key={i} className="space-y-2">
                    <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-brand px-4 py-2 text-white">{a.question}</p>
                    <div className="max-w-[95%] rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-2">
                      {a.text ? <Markdown lang={lang}>{a.text}</Markdown> : <p className="animate-pulse text-slate-500">{name} is thinking…</p>}
                      {a.error && <p className="text-sm text-red-700">{errorText(a.error, name)}</p>}
                      {a.status === "done" && a.id && ready.voice && (
                        <button
                          type="button"
                          onClick={() =>
                            toggle(key, speechPieces(a.text).map((_, j) => `/api/tutor/audio?kind=answer&id=${a.id}&part=${j}`))
                          }
                          className="mt-1 text-sm font-semibold text-brand"
                        >
                          {playing && speech.playing ? "Pause" : "Listen"}
                          {playing && speech.loading && " · getting ready…"}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <form onSubmit={ask} className="mt-4 flex items-end gap-2">
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  // Enter sends, Shift+Enter adds a line. Not while a Telugu or Hindi keyboard is still
                  // composing a word (its Enter only picks the word).
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                    e.preventDefault();
                    // requestSubmit is missing before Safari 16, so press the form's own Send button instead.
                    e.currentTarget.form?.querySelector<HTMLButtonElement>("button[type=submit]")?.click();
                  }
                }}
                rows={2}
                maxLength={1000}
                lang={lang}
                placeholder={{ en: "Type your doubt here…", te: "మీ సందేహం ఇక్కడ రాయండి…", hi: "अपना सवाल यहाँ लिखिए…" }[lang]}
                className="min-w-0 flex-1 resize-none rounded-2xl border border-slate-300 px-4 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
              />
              {canListen && (
                <button
                  type="button"
                  onClick={listen}
                  aria-label={listening ? "Stop listening" : "Speak your question"}
                  className={`grid h-11 shrink-0 place-items-center rounded-full px-4 text-sm font-semibold ${listening ? "animate-pulse bg-red-600 text-white" : "border border-slate-300 bg-white"}`}
                >
                  {listening ? "Stop" : "Speak"}
                </button>
              )}
              <button type="submit" className="h-11 shrink-0 rounded-full bg-brand px-5 font-semibold text-white hover:bg-brand-dark">Ask</button>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
