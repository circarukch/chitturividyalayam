"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Student sign-ups" },
  { href: "/admin/staff", label: "Staff & Roles" },
  { href: "/admin/curriculum", label: "Subjects & Chapters" },
  { href: "/admin/tutors", label: "Tutors" },
  { href: "/admin/protocol", label: "Tutor Protocol" },
  { href: "/admin/usage", label: "Usage & costs" },
  { href: "/admin/view-as", label: "View as" },
] as const;

/** Which tab the page belongs to: the longest tab address the current page starts with. */
function currentTab(path: string) {
  return [...LINKS].reverse().find((l) => path === l.href || path.startsWith(`${l.href}/`))?.href ?? "/admin";
}

/** Fades the tab the moment it's pressed, while its page loads. */
function Label({ text }: { text: string }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? "opacity-50" : undefined}>{text}</span>;
}

export function AdminNav() {
  const current = currentTab(usePathname());
  return (
    <nav aria-label="Admin sections" className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl gap-6 overflow-x-auto px-4">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={l.href === current ? "page" : undefined}
            className={`shrink-0 border-b-2 py-3 text-sm font-semibold ${
              l.href === current ? "border-brand text-brand" : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <Label text={l.label} />
          </Link>
        ))}
      </div>
    </nav>
  );
}
