"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type SpeechState = {
  /** What is playing, e.g. "lesson" or an answer id. */
  key: string | null;
  index: number;
  count: number;
  playing: boolean;
  loading: boolean;
  /** Stopped after a question, waiting for the student to think and press Continue. */
  thinking: boolean;
  error: string | null;
};

/**
 * Plays a list of recordings one after another through a single <audio> element.
 * The first time a piece is asked for it is recorded on the server, which takes a few seconds.
 */
export function useSpeech(rate: number) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const urls = useRef<string[]>([]);
  const pauses = useRef<boolean[]>([]);
  const [state, setState] = useState<SpeechState>({
    key: null,
    index: 0,
    count: 0,
    playing: false,
    loading: false,
    thinking: false,
    error: null,
  });
  /** Which list is loaded and which piece is playing, for event handlers. */
  const pos = useRef({ key: null as string | null, index: 0 });

  /** Pieces already asked for ahead of time, so they aren't asked for twice. */
  const warmed = useRef(new Set<string>());

  const load = useCallback((index: number) => {
    const el = audio.current;
    const src = urls.current[index];
    if (!el || !src) return;
    pos.current.index = index;
    // While this piece plays, have the server record the next one, so there's no long gap between them.
    const next = urls.current[index + 1];
    if (next && !warmed.current.has(next)) {
      warmed.current.add(next);
      fetch(next, { redirect: "manual", credentials: "same-origin" }).catch(() => warmed.current.delete(next));
    }
    setState((s) => ({ ...s, index, loading: true, playing: true, thinking: false, error: null }));
    el.src = src;
    el.play().catch(() => setState((s) => ({ ...s, playing: false, loading: false })));
  }, []);

  useEffect(() => {
    const el = new Audio();
    el.preload = "auto";
    audio.current = el;
    const onPlaying = () => setState((s) => ({ ...s, loading: false, playing: true }));
    const onWaiting = () => setState((s) => ({ ...s, loading: true }));
    const onPause = () => setState((s) => ({ ...s, playing: false }));
    const onEnded = () => {
      const { index } = pos.current;
      if (pauses.current[index] && index + 1 < urls.current.length)
        setState((s) => ({ ...s, playing: false, loading: false, thinking: true }));
      else if (index + 1 < urls.current.length) load(index + 1);
      else setState((s) => ({ ...s, playing: false, loading: false }));
    };
    const onError = () =>
      setState((s) => ({ ...s, playing: false, loading: false, error: "The voice couldn't play just now. Please try again." }));
    el.addEventListener("playing", onPlaying);
    el.addEventListener("waiting", onWaiting);
    el.addEventListener("pause", onPause);
    el.addEventListener("ended", onEnded);
    el.addEventListener("error", onError);
    return () => {
      el.pause();
      el.removeAttribute("src");
      el.removeEventListener("playing", onPlaying);
      el.removeEventListener("waiting", onWaiting);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("ended", onEnded);
      el.removeEventListener("error", onError);
    };
  }, [load]);

  useEffect(() => {
    if (audio.current) audio.current.playbackRate = rate;
  }, [rate, state.index]);

  /** Starts `list` from `index`, or resumes/pauses if `key` is already loaded. */
  const toggle = useCallback(
    (key: string, list: string[], index = 0, pauseAfter: boolean[] = []) => {
      const el = audio.current;
      if (!el) return;
      const s = pos.current;
      if (s.key === key && index === s.index && el.src && !el.ended) {
        if (el.paused) el.play().catch(() => {});
        else el.pause();
        return;
      }
      urls.current = list;
      pauses.current = pauseAfter;
      pos.current = { key, index };
      setState({ key, index, count: list.length, playing: true, loading: true, thinking: false, error: null });
      load(index);
    },
    [load],
  );

  const stop = useCallback(() => {
    audio.current?.pause();
    pos.current = { key: null, index: 0 };
    setState((s) => ({ ...s, key: null, playing: false, loading: false, thinking: false }));
  }, []);

  return { state, toggle, stop };
}
