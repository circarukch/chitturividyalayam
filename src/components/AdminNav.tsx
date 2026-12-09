import Link from "next/link";

const LINKS = [
  { href: "/admin", label: "Student sign-ups" },
  { href: "/admin/materials", label: "Study materials" },
  { href: "/admin/curriculum", label: "Subjects & chapters" },
] as const;

export function AdminNav({ current }: { current: (typeof LINKS)[number]["href"] }) {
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
            {l.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
