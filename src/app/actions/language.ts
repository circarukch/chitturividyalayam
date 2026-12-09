"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { LANG_COOKIE } from "@/lib/i18n/server";
import { createClient, getCurrentProfile } from "@/lib/supabase/server";

export async function setLanguage(formData: FormData) {
  const lang = formData.get("lang") === "te" ? "te" : "en";
  (await cookies()).set(LANG_COOKIE, lang, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });

  // Remember the choice on the student's profile too, so it follows them across devices.
  const profile = await getCurrentProfile();
  if (profile && profile.preferred_lang !== lang) {
    const supabase = await createClient();
    await supabase.from("profiles").update({ preferred_lang: lang }).eq("id", profile.id);
  }
  revalidatePath("/", "layout");
}
