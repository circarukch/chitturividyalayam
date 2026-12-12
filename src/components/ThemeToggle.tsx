"use client";

/** Switches between the light and dark themes and remembers the choice in this browser. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  function toggle() {
    const root = document.documentElement;
    const dark =
      root.dataset.theme === "dark" ||
      (root.dataset.theme !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    const next = dark ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {
      // Private browsing can block storage; the switch still works until the page reloads.
    }
  }
  return (
    <button
      type="button"
      onClick={toggle}
      className={`rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 ${className}`}
    >
      <span className="theme-to-dark">Dark mode</span>
      <span className="theme-to-light">Light mode</span>
    </button>
  );
}
