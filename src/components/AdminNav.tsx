"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "", label: "Student sign-ups" },
  { href: "/grade-requests", label: "Grade requests" },
  { href: "/staff", label: "Staff & Roles" },
  { href: "/curriculum", label: "Subjects & Chapters" },
  { href: "/tutors", label: "Tutors" },
  { href: "/protocol", label: "Tutor Protocol" },
  { href: "/usage", label: "Usage & costs", adminOnly: true },
  { href: "/view-as", label: "View as", adminOnly: true },
] as const;

/** Which tab the page belongs to: the longest tab address the current page starts with. */
function currentTab(path: string, links: { href: string }[]) {
  return [...links].reverse().find((l) => path === l.href || path.startsWith(`${l.href}/`))?.href ?? links[0].href;
}

/** Fades the tab the moment it's pressed, while its page loads. */
function Label({ text }: { text: string }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? "opacity-50" : undefined}>{text}</span>;
}

/**
 * The dashboard tabs. Admins see them under /admin; the Principal and Teachers see the same tabs (view only)
 * under /principal or /teacher, without Usage & costs and View as (admins only).
 */
export function AdminNav({ base = "/admin", readOnly = false }: { base?: string; readOnly?: boolean }) {
  const links = LINKS.filter((l) => !readOnly || !("adminOnly" in l)).map((l) => ({ href: `${base}${l.href}`, label: l.label }));
  const current = currentTab(usePathname(), links);
  return (
    <nav aria-label="Dashboard sections" className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl gap-6 overflow-x-auto px-4">
        {links.map((l) => (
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
