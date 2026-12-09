import { setLanguage } from "@/app/actions/language";
import type { Lang } from "@/data/curriculum";
import { LANGS, LANG_LABEL } from "@/lib/i18n/dictionary";

export function LanguageSwitcher({ lang, label }: { lang: Lang; label: string }) {
  return (
    <form action={setLanguage} className="flex rounded-full border border-slate-300 p-0.5 text-sm" aria-label={label}>
      {LANGS.map((l) => (
        <button
          key={l}
          type="submit"
          name="lang"
          value={l}
          aria-pressed={l === lang}
          lang={l}
          className={`min-h-9 rounded-full px-3 transition-colors ${
            l === lang ? "bg-brand text-white" : "text-slate-700 hover:bg-slate-100"
          }`}
        >
          {LANG_LABEL[l]}
        </button>
      ))}
    </form>
  );
}
