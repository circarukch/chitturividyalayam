import Image from "next/image";
import logo from "../../public/logo.png";
import { LogoutButton } from "./LogoutButton";

export function TopBar({ email, label }: { email: string; label?: string }) {
  return (
    <header className="border-b border-slate-200 bg-white pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3">
        <Image src={logo} alt="" width={40} height={40} className="size-10" />
        <span className="mr-auto font-bold text-brand-dark">
          Chitturi Vidyalayam{label && <span className="ml-2 rounded-full bg-brand-light px-2 py-0.5 text-xs">{label}</span>}
        </span>
        <span className="hidden max-w-56 truncate text-sm text-slate-500 sm:inline">{email}</span>
        <LogoutButton />
      </div>
    </header>
  );
}
