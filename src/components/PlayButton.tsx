"use client";

import { useEffect, useRef, useState } from "react";

/** A small button that plays one recording (a tutor's hello, or a voice sample). */
export function PlayButton({ src, label, className = "" }: { src: string; label: string; className?: string }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "playing" | "error">("idle");

  useEffect(() => {
    const el = new Audio();
    el.preload = "none";
    el.onplaying = () => setState("playing");
    el.onended = () => setState("idle");
    el.onerror = () => setState("error");
    audio.current = el;
    return () => {
      el.pause();
      audio.current = null;
    };
  }, []);

  function toggle() {
    const el = audio.current;
    if (!el) return;
    if (state === "playing" || state === "loading") {
      el.pause();
      setState("idle");
      return;
    }
    // Fetched afresh on every press, so an edited hello is heard straight away instead of the old recording.
    el.src = src;
    setState("loading");
    el.play().catch(() => setState("error"));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className={`rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-brand hover:text-brand ${className}`}
    >
      {state === "playing" ? "Stop" : state === "loading" ? "Getting ready…" : state === "error" ? "Voice not available" : label}
    </button>
  );
}
