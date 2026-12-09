import "server-only";
import { cookies } from "next/headers";
import type { Lang } from "@/data/curriculum";
import { dictionaries } from "./dictionary";

export const LANG_COOKIE = "lang";

export async function getLang(): Promise<Lang> {
  const value = (await cookies()).get(LANG_COOKIE)?.value;
  return value === "te" ? "te" : "en";
}

export async function getDictionary() {
  const lang = await getLang();
  return { lang, t: dictionaries[lang] };
}
