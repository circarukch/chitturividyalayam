import Image from "next/image";
import Link from "next/link";
import logo from "../../public/logo.png";
import { LogoutButton } from "./LogoutButton";
import { ThemeToggle } from "./ThemeToggle";

export function TopBar({
  email,
  label,
  home = "/",
  profile,
  belowBanner,
}: {
  email: string;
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
        <span className="hidden max-w-56 truncate text-sm text-slate-500 sm:inline">{email}</span>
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
