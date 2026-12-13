"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/tutors";

export type NoteKind = "comment" | "doubt";
export type Notes = Record<NoteKind, string>;
type SaveState = "idle" | "saving" | "saved" | "error";

export const NOTE_MAX = 5000;
const KINDS: NoteKind[] = ["comment", "doubt"];

/**
 * A student's two note boxes for a chapter, saved as they type (a moment after they stop), when they leave a box,
 * and when they leave the page. Kept on the server, so they can read and change them later on any device.
 */
export function useLessonNotes(chapterId: string, initial: Partial<Notes>) {
  const [notes, setNotes] = useState<Notes>({ comment: initial.comment ?? "", doubt: initial.doubt ?? "" });
  const [state, setState] = useState<Record<NoteKind, SaveState>>({ comment: "idle", doubt: "idle" });
  /** What the server has, so unchanged text isn't sent again. */
  const saved = useRef<Notes>({ comment: initial.comment ?? "", doubt: initial.doubt ?? "" });
  const latest = useRef(notes);
  const timers = useRef<Partial<Record<NoteKind, ReturnType<typeof setTimeout>>>>({});

  const save = useCallback(
    async (kind: NoteKind, beacon = false) => {
      clearTimeout(timers.current[kind]);
      const body = latest.current[kind];
      if (body === saved.current[kind]) return;
      const payload = JSON.stringify({ chapterId, kind, body });
      if (beacon && typeof navigator !== "undefined" && navigator.sendBeacon) {
        if (navigator.sendBeacon("/api/notes", payload)) saved.current[kind] = body;
        return;
      }
      setState((s) => ({ ...s, [kind]: "saving" }));
      try {
        const res = await fetch("/api/notes", { method: "POST", body: payload, keepalive: true });
        if (!res.ok) throw new Error(String(res.status));
        saved.current[kind] = body;
        setState((s) => ({ ...s, [kind]: latest.current[kind] === body ? "saved" : "saving" }));
      } catch {
        setState((s) => ({ ...s, [kind]: "error" }));
      }
    },
    [chapterId],
  );

  const change = useCallback(
    (kind: NoteKind, value: string) => {
      const v = value.slice(0, NOTE_MAX);
      latest.current = { ...latest.current, [kind]: v };
      setNotes(latest.current);
      setState((s) => ({ ...s, [kind]: "idle" }));
      clearTimeout(timers.current[kind]);
      timers.current[kind] = setTimeout(() => void save(kind), 1200);
    },
    [save],
  );

  // Anything not yet saved goes when the student leaves the page or switches to another app.
  useEffect(() => {
    const leave = () => KINDS.forEach((k) => void save(k, true));
    const hidden = () => document.visibilityState === "hidden" && leave();
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hidden);
      leave();
    };
  }, [save]);

  return { notes, state, change, save };
}

export type LessonNotesApi = ReturnType<typeof useLessonNotes>;

const LABELS: Record<NoteKind, { title: string; hint: string; placeholder: Record<Lang, string> }> = {
  comment: {
    title: "Comments & Suggestions",
    hint: "What you liked, what could be better, or an idea for the tutor.",
    placeholder: {
      en: "Write your comments and suggestions here…",
      te: "మీ అభిప్రాయాలు, సూచనలు ఇక్కడ రాయండి…",
      hi: "अपनी टिप्पणियाँ और सुझाव यहाँ लिखिए…",
    },
  },
  doubt: {
    title: "Doubts",
    hint: "Anything you didn't understand. Your teachers can read your doubts.",
    placeholder: {
      en: "Write your doubts here…",
      te: "మీ సందేహాలు ఇక్కడ రాయండి…",
      hi: "अपने संदेह यहाँ लिखिए…",
    },
  },
};

function stateText(s: SaveState) {
  if (s === "saving") return "Saving…";
  if (s === "saved") return "Saved";
  if (s === "error") return "Not saved yet. Check your internet; it will try again when you leave the box.";
  return "";
}

/** The two boxes. `compact` is the smaller version shown inside the player while listening. */
export function NotesBoxes({ api, lang, compact = false }: { api: LessonNotesApi; lang: Lang; compact?: boolean }) {
  return (
    <div className={`grid gap-3 ${compact ? "mt-3 sm:grid-cols-2" : "sm:grid-cols-2"}`}>
      {KINDS.map((kind) => {
        const id = `note-${kind}${compact ? "-c" : ""}`;
        return (
          <div key={kind} className="min-w-0">
            <label htmlFor={id} className="block text-sm font-semibold text-slate-800">
              {LABELS[kind].title}
            </label>
            {!compact && <p className="text-xs text-slate-500">{LABELS[kind].hint}</p>}
            <textarea
              id={id}
              lang={lang}
              value={api.notes[kind]}
              onChange={(e) => api.change(kind, e.target.value)}
              onBlur={() => void api.save(kind)}
              rows={compact ? 3 : 5}
              maxLength={NOTE_MAX}
              placeholder={LABELS[kind].placeholder[lang]}
              className="mt-1 w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30 sm:text-base"
            />
            <p aria-live="polite" className={`min-h-4 text-xs ${api.state[kind] === "error" ? "text-red-700" : "text-slate-500"}`}>
              {stateText(api.state[kind])}
            </p>
          </div>
        );
      })}
    </div>
  );
}
