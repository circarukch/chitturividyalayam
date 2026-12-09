import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { getDictionary } from "@/lib/i18n/server";
import { isAuthConfigured } from "@/lib/supabase/config";
import { getCurrentProfile, isStaff } from "@/lib/supabase/server";
import { LanguageSwitcher } from "./LanguageSwitcher";

export async function Header() {
  const { lang, t } = await getDictionary();
  const profile = await getCurrentProfile();

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/" className="mr-auto flex items-center gap-2 font-bold text-brand-dark">
          <span aria-hidden className="grid size-9 place-items-center rounded-xl bg-brand text-lg text-white">చి</span>
          <span className="text-lg leading-tight">{t.siteName}</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-2 text-sm">
          <Link href="/learn" className="rounded-full px-3 py-2 hover:bg-slate-100">{t.subjects}</Link>
          {isStaff(profile) && (
            <Link href="/staff" className="rounded-full px-3 py-2 hover:bg-slate-100">{t.dashboard}</Link>
          )}
          {profile ? (
            <form action={logout}>
              <button className="rounded-full px-3 py-2 hover:bg-slate-100">{t.logout}</button>
            </form>
          ) : (
            isAuthConfigured && (
              <>
                <Link href="/login" className="rounded-full px-3 py-2 hover:bg-slate-100">{t.login}</Link>
                <Link href="/signup" className="rounded-full bg-brand px-4 py-2 text-white hover:bg-brand-dark">{t.signup}</Link>
              </>
            )
          )}
          <LanguageSwitcher lang={lang} label={t.language} />
        </nav>
      </div>
    </header>
  );
}
