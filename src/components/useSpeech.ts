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
  /** Finished the last piece. */
  ended: boolean;
  error: string | null;
  /** Seconds into the current piece. */
  time: number;
  /** Playing a short clip (the tutor's hello) before the list starts. */
  intro: boolean;
  /** Stopped for a short break the tutor gives after a topic: its length in seconds, or 0. */
  resting: number;
};

/** Where to start inside a piece: a number of seconds, or a share of the piece (0 to 1) when its length isn't known yet. */
export type StartAt = { seconds: number } | { fraction: number; guess?: number };

const usable = (d: number) => Number.isFinite(d) && d > 0;

/**
 * Plays a list of recordings one after another through a single <audio> element.
 * The first time a piece is asked for it is recorded on the server, which takes a few seconds.
 * `onDuration` hears the real length of each piece as soon as it is known.
 */
export function useSpeech(rate: number, onDuration?: (url: string, seconds: number) => void) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const urls = useRef<string[]>([]);
  const pauses = useRef<boolean[]>([]);
  /** The break (seconds) the tutor gives after each piece, 0 for none. */
  const rests = useRef<number[]>([]);
  /** Makes the link of the tutor's "let's take a break" clip for a break of that many seconds. */
  const restClip = useRef<((seconds: number) => string | undefined) | null>(null);
  /** The break clip is playing (the list stays stopped after it). */
  const inClip = useRef(false);
  const [state, setState] = useState<SpeechState>({
    key: null,
    index: 0,
    count: 0,
    playing: false,
    loading: false,
    thinking: false,
    ended: false,
    error: null,
    time: 0,
    intro: false,
    resting: 0,
  });
  /** Which list is loaded and which piece is playing, for event handlers. */
  const pos = useRef({ key: null as string | null, index: 0 });
  /** Where to jump to once the current piece has loaded. */
  const pending = useRef<StartAt | null>(null);
  /** Where the list starts once the intro clip has finished. */
  const afterIntro = useRef<{ index: number; at: StartAt | null } | null>(null);
  const durationCb = useRef(onDuration);
  useEffect(() => {
    durationCb.current = onDuration;
  }, [onDuration]);

  /** Pieces already asked for ahead of time, so they aren't asked for twice. */
  const warmed = useRef(new Set<string>());

  /** Has the server record a piece ahead of time, then reads how long it is. */
  const warm = useCallback((url: string | undefined) => {
    if (!url || warmed.current.has(url)) return;
    warmed.current.add(url);
    fetch(url, { redirect: "manual", credentials: "same-origin" })
      .then(() => {
        const probe = new Audio();
        probe.preload = "metadata";
        probe.onloadedmetadata = () => {
          if (usable(probe.duration)) durationCb.current?.(url, probe.duration);
          probe.removeAttribute("src");
        };
        probe.src = url;
      })
      .catch(() => warmed.current.delete(url));
  }, []);

  const load = useCallback(
    (index: number, at: StartAt | null = null, autoplay = true) => {
      const el = audio.current;
      const src = urls.current[index];
      if (!el || !src) return;
      pos.current.index = index;
      afterIntro.current = null;
      inClip.current = false;
      pending.current = at && ("seconds" in at ? at.seconds > 0.2 : at.fraction > 0.002) ? at : null;
      // While this piece plays, have the server record the next one, so there's no long gap between them.
      warm(urls.current[index + 1]);
      setState((s) => ({
        ...s,
        index,
        loading: autoplay,
        playing: autoplay,
        thinking: false,
        ended: false,
        error: null,
        intro: false,
        resting: 0,
        time: at ? ("seconds" in at ? at.seconds : (at.guess ?? 0)) : 0,
      }));
      el.src = src;
      if (autoplay) el.play().catch(() => setState((s) => ({ ...s, playing: false, loading: false })));
      else el.load();
    },
    [warm],
  );

  useEffect(() => {
    const el = new Audio();
    el.preload = "auto";
    audio.current = el;
    const onPlaying = () => setState((s) => ({ ...s, loading: false, playing: true }));
    const onWaiting = () => setState((s) => ({ ...s, loading: true }));
    const onPause = () => setState((s) => ({ ...s, playing: false }));
    const onTime = () => {
      if (pending.current || afterIntro.current || inClip.current) return;
      setState((s) => (Math.abs(s.time - el.currentTime) < 0.05 ? s : { ...s, time: el.currentTime }));
    };
    const onMeta = () => {
      if (afterIntro.current || inClip.current) return;
      if (usable(el.duration)) {
        const url = urls.current[pos.current.index];
        if (url) durationCb.current?.(url, el.duration);
      }
      const at = pending.current;
      if (!at || !usable(el.duration)) return;
      pending.current = null;
      const t = Math.max(0, Math.min(el.duration - 0.3, "seconds" in at ? at.seconds : at.fraction * el.duration));
      try {
        el.currentTime = t;
      } catch {
        // Some browsers refuse a jump this early; the piece then plays from its start.
      }
      setState((s) => ({ ...s, time: t }));
    };
    const onEnded = () => {
      const next = afterIntro.current;
      if (next) return load(next.index, next.at);
      if (inClip.current) {
        inClip.current = false;
        return setState((s) => ({ ...s, playing: false, loading: false }));
      }
      const { index } = pos.current;
      const rest = rests.current[index] ?? 0;
      if (rest > 0 && !pauses.current[index] && index + 1 < urls.current.length) {
        setState((s) => ({ ...s, playing: false, loading: false, resting: rest }));
        // The tutor says it's time for a short break. The lesson stays stopped until the student carries on.
        const clip = restClip.current?.(rest);
        if (clip) {
          inClip.current = true;
          el.src = clip;
          el.play().catch(() => {
            inClip.current = false;
            setState((s) => ({ ...s, playing: false }));
          });
        }
        return;
      }
      if (pauses.current[index] && index + 1 < urls.current.length)
        setState((s) => ({ ...s, playing: false, loading: false, thinking: true }));
      else if (index + 1 < urls.current.length) load(index + 1);
      else setState((s) => ({ ...s, playing: false, loading: false, ended: true }));
    };
    const onError = () => {
      // A hello that can't play mustn't hold up the lesson.
      const next = afterIntro.current;
      if (next) return load(next.index, next.at);
      // Nor can a break announcement: the break goes on silently.
      if (inClip.current) {
        inClip.current = false;
        return setState((s) => ({ ...s, playing: false, loading: false }));
      }
      setState((s) => ({ ...s, playing: false, loading: false, error: "The voice couldn't play just now. Please try again." }));
    };
    el.addEventListener("playing", onPlaying);
    el.addEventListener("waiting", onWaiting);
    el.addEventListener("pause", onPause);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("loadedmetadata", onMeta);
    el.addEventListener("durationchange", onMeta);
    el.addEventListener("ended", onEnded);
    el.addEventListener("error", onError);
    return () => {
      el.pause();
      el.removeAttribute("src");
      el.removeEventListener("playing", onPlaying);
      el.removeEventListener("waiting", onWaiting);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("loadedmetadata", onMeta);
      el.removeEventListener("durationchange", onMeta);
      el.removeEventListener("ended", onEnded);
      el.removeEventListener("error", onError);
    };
  }, [load]);

  useEffect(() => {
    if (audio.current) audio.current.playbackRate = rate;
  }, [rate, state.index]);

  /**
   * Starts `list` from `index` (and `at` inside it), or resumes/pauses if `key` is already loaded there.
   * With `intro`, that clip plays first.
   */
  const toggle = useCallback(
    (
      key: string,
      list: string[],
      index = 0,
      pauseAfter: boolean[] = [],
      at: StartAt | null = null,
      intro?: string,
      breaks?: { after: number[]; clip: (seconds: number) => string | undefined },
    ) => {
      const el = audio.current;
      if (!el) return;
      const s = pos.current;
      rests.current = breaks?.after ?? [];
      restClip.current = breaks?.clip ?? null;
      if (s.key === key && index === s.index && el.src && !el.ended && !at && !inClip.current) {
        if (el.paused) el.play().catch(() => {});
        else el.pause();
        return;
      }
      urls.current = list;
      pauses.current = pauseAfter;
      pos.current = { key, index };
      inClip.current = false;
      setState({ key, index, count: list.length, playing: true, loading: true, thinking: false, ended: false, error: null, time: 0, intro: false, resting: 0 });
      if (!intro) return load(index, at);
      // Have the server record the lesson's first piece while the hello plays.
      warm(list[index]);
      afterIntro.current = { index, at };
      pending.current = null;
      setState((s) => ({ ...s, intro: true, time: at ? ("seconds" in at ? at.seconds : (at.guess ?? 0)) : 0 }));
      el.src = intro;
      el.play().catch(() => setState((s) => ({ ...s, playing: false, loading: false })));
    },
    [load, warm],
  );

  /** Jumps to piece `index` at `at` within what is loaded, keeping it playing or paused as it was. */
  const seek = useCallback(
    (index: number, at: StartAt) => {
      const el = audio.current;
      if (!el || !pos.current.key || index < 0 || index >= urls.current.length) return;
      const stopped = state.thinking || state.ended || state.resting > 0;
      const keepPlaying = (!el.paused && !inClip.current) || el.ended || Boolean(afterIntro.current);
      if (!afterIntro.current && !inClip.current && !state.resting && index === pos.current.index && el.src && el.readyState >= 1 && usable(el.duration)) {
        const t = Math.max(0, Math.min(el.duration - 0.3, "seconds" in at ? at.seconds : at.fraction * el.duration));
        el.currentTime = t;
        setState((s) => ({ ...s, time: t, thinking: false, ended: false, resting: 0 }));
        if (el.paused && stopped) el.play().catch(() => {});
        return;
      }
      load(index, at, keepPlaying || stopped);
    },
    [load, state.thinking, state.ended, state.resting],
  );

  const pause = useCallback(() => audio.current?.pause(), []);

  const stop = useCallback(() => {
    audio.current?.pause();
    pos.current = { key: null, index: 0 };
    afterIntro.current = null;
    inClip.current = false;
    setState((s) => ({ ...s, key: null, playing: false, loading: false, thinking: false, ended: false, time: 0, intro: false, resting: 0 }));
  }, []);

  return { state, toggle, seek, pause, stop };
}
