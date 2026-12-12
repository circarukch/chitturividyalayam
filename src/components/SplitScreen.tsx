import type { ReactNode } from "react";
import { BrandPanel } from "./BrandPanel";
import { ThemeToggle } from "./ThemeToggle";

/** Logo on the left half, content on the right half. Stacks on narrow screens. */
export function SplitScreen({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh md:grid-cols-2">
      <BrandPanel />
      <section className="relative flex items-start justify-center bg-white px-6 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] md:items-center md:py-12">
        <ThemeToggle className="absolute top-3 right-3 py-1.5 text-xs" />
        <div className="w-full max-w-sm pt-6 md:pt-0">{children}</div>
      </section>
    </div>
  );
}
