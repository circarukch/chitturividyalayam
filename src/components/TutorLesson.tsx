"use client";

import Link from "next/link";
import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Markdown } from "./Markdown";
import { useSpeech, type StartAt } from "./useSpeech";
import { Spinner } from "./PageLoading";
import { endsWithThink, fingerprint, pieceText, speechPieces, speechPiecesWithTopics } from "@/lib/speech";
import { countdown, planBreaks } from "@/lib/lesson-breaks";
import { NotesBoxes, useLessonNotes, type Notes } from "./LessonNotes";
import { clock, locate, pieceLengths, pieceSentences, type Sentence } from "@/lib/lesson-timing";
import { breakWords, isLang, LANG_CODE, LANG_LABEL, LANGS, lessonGreeting, tutorName, type Lang } from "@/lib/tutors";

/** Where a student paused a spoken lesson, as saved on the server. */
export type SavedProgress = { fp: string; part: number; seconds: number; durations: number[]; finished: boolean; at: string };
type Spot = { fp: string; part: number; seconds: number; finished: boolean; at: string };
type Lengths = { fp: string; list: (number | null)[] };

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
  previewHref = "/admin/tutors",
  listenOnly = false,
  progress = {},
  studentName,
  units: savedUnits = {},
  notes: savedNotes = {},
}: {
  /** Which saved lessons are spoken in parts that end with each topic (written since tutor breaks came in). */
  units?: Partial<Record<Lang, boolean>>;
  /** The student's saved Comments & Suggestions and Doubts for this chapter. */
  notes?: Partial<Notes>;
  /** The signed-in student's name, for the tutor's hello. */
  studentName?: string | null;
  /** Where this student paused this tutor's lesson before, per language. */
  progress?: Partial<Record<Lang, SavedProgress>>;
  backHref: string;
  /** Opens in this language (from a link), instead of the last one used. */
  initialLang?: Lang;
  /** An admin (or the Principal or a Teacher) listening from the Tutors tab. */
  preview?: boolean;
  /** Where "Pick another lesson or tutor" goes in a preview. */
  previewHref?: string;
  /** The Principal or a Teacher: listen only, with no questions, notes or saved progress. */
  listenOnly?: boolean;
  chapterId: string;
  tutor: TutorCard;
  saved: Partial<Record<Lang, string>>;
  ready: { ai: boolean; voice: boolean };
  hasMaterials: boolean;
}) {
  const lang = useSyncExternalStore(langStore.subscribe, langStore.get, () => "en" as Lang);
  const [lessons, setLessons] = useState(saved);
  const [units, setUnits] = useState(savedUnits);
  const notesApi = useLessonNotes(chapterId, savedNotes);
  const [notesOpen, setNotesOpen] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string>();
  const [rate, setRate] = useState(1);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [question, setQuestion] = useState("");
  const [listening, setListening] = useState(false);
  const canListen = useSyncExternalStore(noSubscribe, () => Boolean(speechRecognition()), () => false);
  const rec = useRef<SpeechRec | null>(null);
  const [spots, setSpots] = useState<Partial<Record<Lang, Spot>>>(() =>
    Object.fromEntries(Object.entries(progress).map(([l, p]) => [l, { fp: p.fp, part: p.part, seconds: p.seconds, finished: p.finished, at: p.at }])),
  );
  const [lengthsByLang, setLengthsByLang] = useState<Partial<Record<Lang, Lengths>>>(() =>
    Object.fromEntries(Object.entries(progress).map(([l, p]) => [l, { fp: p.fp, list: p.durations.map((d) => d || null) }])),
  );
  /** Facts the speech player's event handlers need, always up to date. */
  const live = useRef({ lang: "en" as Lang, fp: "", urls: [] as string[] });
  const onDuration = useCallback((url: string, seconds: number) => {
    const { lang: l, fp: f, urls } = live.current;
    const i = urls.indexOf(url);
    if (i < 0 || !f) return;
    setLengthsByLang((m) => {
      const cur = m[l]?.fp === f ? m[l]!.list : [];
      if (cur[i] && Math.abs(cur[i]! - seconds) < 0.05) return m;
      const list = urls.map((_, j) => (j === i ? seconds : (cur[j] ?? null)));
      return { ...m, [l]: { fp: f, list } };
    });
  }, []);
  const { state: speech, toggle, seek, stop } = useSpeech(rate, onDuration);

  useEffect(() => {
    if (initialLang) langStore.set(initialLang);
  }, [initialLang]);

  const name = tutorName(tutor, lang);
  const lesson = lessons[lang];
  const unitsOn = Boolean(units[lang]);
  const split = useMemo(
    () => (lesson && status !== "writing" ? speechPiecesWithTopics(lesson, unitsOn) : { pieces: [] as string[], topicStart: [] as boolean[] }),
    [lesson, status, unitsOn],
  );
  const pieces = split.pieces;
  const lessonUrls = useMemo(
    () => pieces.map((_, i) => `/api/tutor/audio?kind=lesson&chapter=${chapterId}&lang=${lang}&tutor=${tutor.id}&part=${i}`),
    [pieces, chapterId, lang, tutor.id],
  );
  const lessonKey = `lesson:${lang}`;
  const thinkStops = useMemo(() => pieces.map(endsWithThink), [pieces]);
  // Lessons spoken by topic have their own set of parts, so a place saved in the older parts isn't reused.
  const fp = useMemo(() => (lesson && status !== "writing" ? fingerprint(lesson) + (unitsOn ? "u" : "") : ""), [lesson, status, unitsOn]);
  const texts = useMemo(() => pieces.map(pieceText), [pieces]);
  const sentences = useMemo(() => pieceSentences(pieces), [pieces]);
  useEffect(() => {
    live.current = { lang, fp, urls: lessonUrls };
  }, [lang, fp, lessonUrls]);

  // What this browser remembers is used when it is newer than the server's copy (or the server couldn't save).
  useEffect(() => {
    const fromDevice: Partial<Record<Lang, Spot & { durations?: number[] }>> = {};
    for (const l of LANGS) {
      try {
        const v = JSON.parse(readStore(progressKey(chapterId, tutor.id, l)) ?? "null");
        if (v && typeof v.part === "number" && typeof v.at === "string") fromDevice[l] = v;
      } catch {
        // Unreadable: ignore it.
      }
    }
    if (!Object.keys(fromDevice).length) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage can only be read after the page has loaded
    setSpots((m) => {
      const next = { ...m };
      for (const [l, v] of Object.entries(fromDevice) as [Lang, Spot][]) if (!next[l] || next[l]!.at < v.at) next[l] = v;
      return next;
    });
    setLengthsByLang((m) => {
      const next = { ...m };
      for (const [l, v] of Object.entries(fromDevice) as [Lang, Spot & { durations?: number[] }][]) {
        const known = next[l]?.fp === v.fp ? next[l]!.list.filter(Boolean).length : 0;
        if (v.durations && v.durations.filter(Boolean).length > known) next[l] = { fp: v.fp, list: v.durations.map((d) => d || null) };
      }
      return next;
    });
  }, [chapterId, tutor.id]);

  const known = useMemo(() => (lengthsByLang[lang]?.fp === fp ? lengthsByLang[lang]!.list : []), [lengthsByLang, lang, fp]);
  const timing = useMemo(() => pieceLengths(texts, known, lang), [texts, known, lang]);
  /** The short breaks the tutor gives after long topics: seconds after each part, 0 for none. */
  const breaksAfter = useMemo(() => planBreaks(timing.lengths, split.topicStart, thinkStops), [timing.lengths, split.topicStart, thinkStops]);
  const breaks = useMemo(
    () => ({
      after: breaksAfter,
      clip: (secs: number) => (ready.voice ? `/api/tutor/audio?kind=break&tutor=${tutor.id}&lang=${lang}&secs=${secs}` : undefined),
    }),
    [breaksAfter, ready.voice, tutor.id, lang],
  );
  const breakCount = breaksAfter.filter(Boolean).length;
  const spotRaw = spots[lang];
  const spot = spotRaw && spotRaw.fp === fp && spotRaw.part < pieces.length ? spotRaw : undefined;

  function pickLang(l: Lang) {
    if (status === "writing") return;
    saveProgress();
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
    // A lesson written now is saved to be spoken topic by topic.
    setUnits((u) => ({ ...u, [lang]: true }));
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

  // The tutor's short break: a countdown, after which the student carries on when they are ready.
  const resting = lessonPlaying && speech.resting > 0;
  const [restLeft, setRestLeft] = useState(0);
  useEffect(() => {
    if (!resting) return;
    const end = Date.now() + speech.resting * 1000;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- starts the countdown the moment the break begins
    setRestLeft(speech.resting);
    const t = setInterval(() => {
      const left = Math.max(0, (end - Date.now()) / 1000);
      setRestLeft(left);
      if (!left) clearInterval(t);
    }, 500);
    return () => clearInterval(t);
  }, [resting, speech.resting, speech.index]);

  // Where the student is in the whole lesson, in seconds.
  const position = lessonPlaying
    ? speech.ended
      ? timing.total
      : (timing.starts[speech.index] ?? 0) + Math.min(speech.time, timing.lengths[speech.index] ?? 0)
    : spot && !spot.finished
      ? (timing.starts[spot.part] ?? 0) + Math.min(spot.seconds, timing.lengths[spot.part] ?? 0)
      : 0;
  const [drag, setDrag] = useState<number | null>(null);
  const dragTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const shown = drag ?? position;
  const hasSpot = Boolean(spot && !spot.finished && position > 1);

  /** The spot to save: thinking about a question counts as done with that part. */
  const snapshot = useRef<() => Spot | null>(() => null);
  useEffect(() => {
    snapshot.current = () => {
      if (!fp || !pieces.length) return null;
      const at = new Date().toISOString();
      if (!lessonPlaying) return spot ? { ...spot, at } : null;
      if (speech.ended) return { fp, part: 0, seconds: 0, finished: true, at };
      if (speech.thinking || speech.resting) return { fp, part: Math.min(speech.index + 1, pieces.length - 1), seconds: 0, finished: false, at };
      return { fp, part: speech.index, seconds: speech.time, finished: false, at };
    };
  });

  const lengthsByLangRef = useRef(lengthsByLang);
  useEffect(() => {
    lengthsByLangRef.current = lengthsByLang;
  }, [lengthsByLang]);

  const saveProgress = useCallback(
    (beacon = false) => {
      if (listenOnly) return;
      const s = snapshot.current();
      const { lang: l, fp: f } = live.current;
      if (!s || s.fp !== f) return;
      setSpots((m) => ({ ...m, [l]: s }));
      const durations = (lengthsByLangRef.current[l]?.fp === f ? lengthsByLangRef.current[l]!.list : []).map((d) => d ?? 0);
      writeStore(progressKey(chapterId, tutor.id, l), JSON.stringify({ ...s, durations }));
      const body = JSON.stringify({ chapterId, tutorId: tutor.id, lang: l, fp: f, part: s.part, seconds: s.seconds, durations, finished: s.finished });
      if (beacon && typeof navigator !== "undefined" && navigator.sendBeacon) navigator.sendBeacon("/api/tutor/progress", body);
      else fetch("/api/tutor/progress", { method: "POST", body, keepalive: true }).catch(() => {});
    },
    [chapterId, tutor.id, listenOnly],
  );

  // Save when the lesson pauses, moves to another part, stops for a question or ends; and every 15 seconds while it plays.
  useEffect(() => {
    if (lessonPlaying) saveProgress();
  }, [lessonPlaying, speech.playing, speech.index, speech.thinking, speech.resting, speech.ended, saveProgress]);
  useEffect(() => {
    if (!lessonPlaying || !speech.playing) return;
    const t = setInterval(() => saveProgress(), 15_000);
    return () => clearInterval(t);
  }, [lessonPlaying, speech.playing, saveProgress]);
  // And when the student leaves the page or switches to another app.
  useEffect(() => {
    const leave = () => saveProgress(true);
    const hidden = () => document.visibilityState === "hidden" && leave();
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hidden);
      leave();
    };
  }, [saveProgress]);

  /** How to start inside a part: exact seconds when its length is known, otherwise a share of it. */
  function startAt(part: number, within: number): StartAt | null {
    if (within < 0.5) return null;
    return known[part] ? { seconds: within } : { fraction: within / (timing.lengths[part] || 1), guess: within };
  }

  /** Moves to a time in the whole lesson, keeping it playing or paused. */
  function goTo(t: number) {
    const { part, within } = locate(Math.max(0, Math.min(t, timing.total - 0.5)), timing.starts, timing.lengths);
    if (lessonPlaying) seek(part, startAt(part, within) ?? { seconds: 0 });
    else {
      const s = { fp, part, seconds: within, finished: false, at: new Date().toISOString() };
      setSpots((m) => ({ ...m, [lang]: s }));
      writeStore(progressKey(chapterId, tutor.id, lang), JSON.stringify({ ...s, durations: known.map((d) => d ?? 0) }));
    }
  }

  /** Plays from a time in the whole lesson (tapping a sentence). */
  function playFrom(t: number) {
    const { part, within } = locate(t, timing.starts, timing.lengths);
    toggle(lessonKey, lessonUrls, part, thinkStops, startAt(part, within) ?? { seconds: 0 }, undefined, breaks);
  }

  /** The tutor says hello once each time the student opens the lesson: by name, or welcome back when carrying on. */
  const greeted = useRef(false);
  function hello(back: boolean) {
    if (greeted.current) return undefined;
    greeted.current = true;
    return `/api/tutor/audio?kind=greeting&tutor=${tutor.id}&lang=${lang}${back ? "&back=1" : ""}`;
  }
  const [greetingBack, setGreetingBack] = useState(false);
  const greetingText = lessonGreeting(tutor, lang, studentName, greetingBack);

  function mainButton() {
    if (lessonPlaying && (speech.thinking || speech.resting)) return toggle(lessonKey, lessonUrls, speech.index + 1, thinkStops, null, undefined, breaks);
    if (lessonPlaying && !speech.ended) return toggle(lessonKey, lessonUrls, speech.index, thinkStops, null, undefined, breaks);
    const back = !lessonPlaying && hasSpot && Boolean(spot);
    setGreetingBack(back);
    if (!back || !spot) return toggle(lessonKey, lessonUrls, 0, thinkStops, null, hello(false), breaks);
    toggle(lessonKey, lessonUrls, spot.part, thinkStops, startAt(spot.part, spot.seconds), hello(true), breaks);
  }

  const mainLabel =
    lessonPlaying && (speech.thinking || speech.resting)
      ? "Continue"
      : lessonPlaying && speech.ended
        ? "Listen again"
        : lessonPlaying && speech.playing
          ? "Pause"
          : lessonPlaying
            ? "Resume"
            : hasSpot
              ? `Continue from ${clock(position)}`
              : spot?.finished
                ? "Listen again"
                : `Listen to ${name}`;

  // The sentence being spoken now.
  const nowPart = lessonPlaying ? speech.index : (spot?.part ?? 0);
  const nowShare = (lessonPlaying ? speech.time : (spot?.seconds ?? 0)) / (timing.lengths[nowPart] || 1);
  const activeSentence =
    lessonPlaying || hasSpot
      ? (sentences[nowPart]?.flat().find((x) => nowShare >= x.start && nowShare < x.end) ?? sentences[nowPart]?.flat().at(-1))
      : undefined;
  const activeId = activeSentence ? `${activeSentence.part}:${activeSentence.paragraph}:${activeSentence.start}` : "";

  // The whole written lesson is drawn once, not on every tick of the timer.
  const lessonView = useMemo(() => (lesson ? <Markdown lang={lang}>{lesson}</Markdown> : null), [lesson, lang]);

  return (
    <section className="mt-8 rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-4 rounded-t-3xl bg-gradient-to-r from-brand to-logo-sky p-5 text-white">
        <span aria-hidden className="grid size-16 place-items-center rounded-full bg-white/95 text-4xl shadow">
          {tutor.avatar}
        </span>
        <div className="mr-auto min-w-0">
          <p className="text-sm text-white/80">{preview ? (listenOnly ? "Listening: AI tutor" : "Admin preview: AI tutor") : "Your AI tutor"}</p>
          <p className="text-xl font-bold" lang={lang}>
            {name}
          </p>
          <Link href={preview ? previewHref : backHref} className="text-sm text-white/90 underline">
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
                    onClick={mainButton}
                    className="rounded-full bg-accent px-5 py-2 font-semibold text-white hover:bg-accent-dark"
                  >
                    {mainLabel}
                  </button>
                  <button
                    type="button"
                    aria-label="Go back 10 seconds"
                    disabled={shown < 1}
                    onClick={() => goTo(shown - 10)}
                    className="rounded-full border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-40 sm:py-2"
                  >
                    Back 10s
                  </button>
                  <button
                    type="button"
                    aria-label="Go forward 10 seconds"
                    disabled={shown >= timing.total - 1}
                    onClick={() => goTo(shown + 10)}
                    className="rounded-full border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-40 sm:py-2"
                  >
                    Forward 10s
                  </button>
                  <select
                    aria-label="Speed"
                    value={rate}
                    onChange={(e) => setRate(Number(e.target.value))}
                    className="rounded-full border border-slate-300 px-2 py-1.5 text-sm sm:py-2"
                  >
                    {RATES.map((r) => (
                      <option key={r} value={r}>
                        {r === 1 ? "Normal speed" : r < 1 ? "Slower" : "Faster"}
                      </option>
                    ))}
                  </select>
                  {!listenOnly && (
                  <button
                    type="button"
                    aria-expanded={notesOpen}
                    onClick={() => setNotesOpen((o) => !o)}
                    className={`rounded-full border px-3 py-1.5 text-sm sm:py-2 ${notesOpen ? "border-brand bg-brand-light font-semibold text-brand-dark" : "border-slate-300"}`}
                  >
                    {notesOpen ? "Hide notes" : "My notes"}
                  </button>
                  )}
                  {lessonPlaying && speech.loading && (
                    <span role="status" className="ml-auto flex items-center gap-2 text-sm text-slate-500">
                      <Spinner className="size-4" />
                      Getting ready…
                    </span>
                  )}
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <span className="shrink-0 text-sm tabular-nums text-slate-700">{clock(shown)}</span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, Math.floor(timing.total))}
                    step={1}
                    value={Math.min(Math.floor(shown), Math.floor(timing.total))}
                    aria-label="Lesson time"
                    aria-valuetext={`${clock(shown)} of ${clock(timing.total)}`}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setDrag(v);
                      clearTimeout(dragTimer.current);
                      // Jump once the student stops moving the slider, not at every step on the way.
                      dragTimer.current = setTimeout(() => {
                        goTo(v);
                        setTimeout(() => setDrag(null), 400);
                      }, 300);
                    }}
                    className="lesson-seek min-w-0 flex-1"
                  />
                  <span
                    className="shrink-0 text-sm tabular-nums text-slate-500"
                    title={timing.exact ? "Length of the lesson" : "Close estimate until every part has been played once"}
                  >
                    {timing.exact ? "" : "about "}
                    {clock(timing.total)}
                  </span>
                </div>
                {breakCount > 0 && !lessonPlaying && !hasSpot && (
                  <p className="mt-2 text-xs text-slate-500">
                    {name} will give {breakCount === 1 ? "a short break" : `${breakCount} short breaks`} after the longer topics. You can still pause any time.
                  </p>
                )}
                {!lessonPlaying && hasSpot && (
                  <button
                    type="button"
                    onClick={() => {
                      setGreetingBack(false);
                      toggle(lessonKey, lessonUrls, 0, thinkStops, null, hello(false), breaks);
                    }}
                    className="text-sm font-semibold text-brand underline"
                  >
                    Start from the beginning instead
                  </button>
                )}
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
                ) : null}
                {resting && (
                  <div lang={lang} role="status" className="mt-2 rounded-xl bg-green-50 p-3 text-sm text-green-900 ring-1 ring-green-200">
                    {restLeft > 0 ? (
                      <>
                        <p className="font-semibold">
                          {
                            {
                              en: `Short break: ${countdown(restLeft)} left`,
                              te: `చిన్న విరామం: ఇంకా ${countdown(restLeft)}`,
                              hi: `छोटा ब्रेक: ${countdown(restLeft)} बाकी`,
                            }[lang]
                          }
                        </p>
                        <p className="mt-1">
                          {
                            {
                              en: `${name} is giving you ${breakWords(lang, speech.resting)} to stand up, stretch, rest your eyes and drink some water. Press Continue whenever you are ready.`,
                              te: `లేచి నిలబడి, ఒళ్ళు విరుచుకుని, కళ్ళకు విశ్రాంతి ఇచ్చి, నీళ్ళు తాగడానికి ${name} మీకు ${breakWords(lang, speech.resting)} ఇస్తున్నారు. సిద్ధమైనప్పుడు Continue నొక్కండి.`,
                              hi: `${name} आपको खड़े होने, स्ट्रेच करने, आँखों को आराम देने और पानी पीने के लिए ${breakWords(lang, speech.resting)} दे ${tutor.gender === "male" ? "रहे" : "रही"} हैं। जब तैयार हों, Continue दबाइए।`,
                            }[lang]
                          }
                        </p>
                      </>
                    ) : (
                      <p className="font-semibold">
                        {
                          {
                            en: "Break is over. Press Continue when you are ready.",
                            te: "విరామం అయిపోయింది. సిద్ధమైనప్పుడు Continue నొక్కండి.",
                            hi: "ब्रेक खत्म हुआ। तैयार हों तो Continue दबाइए।",
                          }[lang]
                        }
                      </p>
                    )}
                  </div>
                )}
                {notesOpen && <NotesBoxes api={notesApi} lang={lang} compact />}
                {lessonPlaying && speech.intro && (
                  <p lang={lang} role="status" className="mt-3 rounded-xl bg-brand-light/60 p-3 text-sm font-medium text-brand-dark sm:text-base">
                    {greetingText}
                  </p>
                )}
                {!(lessonPlaying && speech.thinking) && !notesOpen && <FollowAlong sentences={sentences} activeId={activeId} lang={lang} onPick={(x) => playFrom((timing.starts[x.part] ?? 0) + x.start * (timing.lengths[x.part] ?? 0))} />}
                {speech.error && speech.key === lessonKey && <p className="mt-2 text-sm text-red-700">{speech.error}</p>}
              </div>
            )}
            {status === "writing" && (
              <p className="mb-3 animate-pulse text-sm font-medium text-brand">✍️ {name} is preparing your lesson…</p>
            )}
            {lessonView}
          </>
        )}

        {lesson && status !== "writing" && !notesOpen && !listenOnly && (
          <div className="mt-8 border-t border-slate-200 pt-6">
            <h2 className="text-lg font-semibold">My notes</h2>
            <p className="mb-3 text-sm text-slate-600">
              Write while you listen. Your notes are saved as you type, and you can come back and change them any time. Please don&apos;t write
              personal details like your address or phone number.
            </p>
            <NotesBoxes api={notesApi} lang={lang} />
          </div>
        )}

        {lesson && status !== "writing" && !listenOnly && (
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

const progressKey = (chapter: string, tutor: string, lang: Lang) => `cv-progress:${chapter}:${tutor}:${lang}`;

/**
 * The lesson's words, scrolling along with the voice. The sentence being said is highlighted;
 * tapping a sentence plays the lesson from there.
 */
const FollowAlong = memo(function FollowAlong({
  sentences,
  activeId,
  lang,
  onPick,
}: {
  sentences: Sentence[][][];
  activeId: string;
  lang: Lang;
  onPick: (s: Sentence) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const touched = useRef(0);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);


  const user = () => (touched.current = Date.now());
  const body = useMemo(
    () =>
      sentences.map((paras, i) =>
        paras.map((list, j) => (
          <p key={`${i}:${j}`} className="mb-2 last:mb-0">
            {list.map((x) => (
              <span key={x.start} data-id={`${x.part}:${x.paragraph}:${x.start}`} onClick={() => pick.current(x)} className="follow-sentence">
                {x.text}{" "}
              </span>
            ))}
          </p>
        )),
      ),
    [sentences],
  );

  // Marks the spoken sentence without drawing the whole text again, and scrolls it to the middle of the box,
  // unless the student scrolled the text themselves in the last few seconds.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.querySelector('[data-on="true"]')?.removeAttribute("data-on");
    const on = activeId ? el.querySelector<HTMLElement>(`[data-id="${activeId}"]`) : null;
    if (!on) return;
    on.setAttribute("data-on", "true");
    if (Date.now() - touched.current < 5000) return;
    el.scrollTo({ top: on.offsetTop - el.clientHeight / 2 + on.offsetHeight / 2, behavior: "smooth" });
  }, [activeId, body]);

  return (
    <div
      ref={box}
      lang={lang}
      onWheel={user}
      onTouchMove={user}
      aria-label="Lesson text. Tap a sentence to listen from there."
      className="relative mt-3 h-28 overflow-y-auto overscroll-contain rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-600 ring-1 ring-slate-200 sm:h-40 sm:text-base"
    >
      {body}
    </div>
  );
});
