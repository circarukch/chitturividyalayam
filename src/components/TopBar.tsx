import Image from "next/image";
import Link from "next/link";
import logo from "../../public/logo.png";
import { LogoutButton } from "./LogoutButton";
import { ThemeToggle } from "./ThemeToggle";
import { greeting } from "@/lib/greeting";

export function TopBar({
  email,
  name,
  label,
  home = "/",
  profile,
  belowBanner,
}: {
  email: string;
  /** The person's name, for "Hi Gagana". */
  name?: string | null;
  label?: string;
  home?: string;
  profile?: boolean;
  /** A banner above already leaves room for the phone's notch. */
  belowBanner?: boolean;
}) {
  return (
    <header className={`border-b border-slate-200 bg-white ${belowBanner ? "" : "pt-[env(safe-area-inset-top)]"}`}>
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3">
        {/* A plain link, so a click reloads this user's home page. It goes there directly, without a stop at the front page. */}
        <a href={home} className="mr-auto flex items-center gap-3 rounded-full font-bold text-brand-dark">
          <Image src={logo} alt="" width={40} height={40} className="size-10" />
          <span>
            Chitturi Vidyalayam{label && <span className="ml-2 rounded-full bg-brand-light px-2 py-0.5 text-xs">{label}</span>}
          </span>
        </a>
        <span className="flex min-w-0 max-w-56 flex-col text-right leading-tight" title={email}>
          <span data-testid="greeting" className="truncate font-semibold text-slate-800">{greeting(name)}</span>
          {email && <span className="hidden truncate text-xs text-slate-500 sm:inline">{email}</span>}
        </span>
        {profile && (
          <Link href="/profile" className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">
            My profile
          </Link>
        )}
        <ThemeToggle />
        <LogoutButton />
      </div>
    </header>
  );
}
