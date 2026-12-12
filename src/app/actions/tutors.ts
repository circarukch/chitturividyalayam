"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { canLearn } from "@/lib/access";
import { createClient, getProfile } from "@/lib/supabase/server";
import { ALL_VOICES, isLang, LANG_COOKIE, LANGS, type Lang } from "@/lib/tutors";
import { isAiConfigured, LESSON_TAG } from "@/lib/ai/client";
import { collectPrepared, lessonId, startPreparing } from "@/lib/ai/prepare";
import { getCurriculum } from "@/lib/curriculum";
import { isServiceConfigured } from "@/lib/supabase/admin";

const text = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);

function done(path: string, message?: string): never {
  revalidatePath("/", "layout");
  redirect(message ? `${path}${path.includes("?") ? "&" : "?"}msg=${encodeURIComponent(message)}` : path);
}

async function adminClient() {
  const me = await getProfile();
  if (me?.role !== "admin") redirect("/");
  return createClient();
}

const PAGE = "/admin/tutors";

/** Adds a tutor, or edits one when an id is given. */
export async function saveTutor(fd: FormData) {
  const supabase = await adminClient();
  const id = text(fd, "id", 36);
  const gender = text(fd, "gender", 10);
  const voice = text(fd, "voice", 60);
  const row = {
    name: text(fd, "name", 60),
    name_te: text(fd, "name_te", 60),
    name_hi: text(fd, "name_hi", 60),
    gender: gender === "male" ? "male" : "female",
    voice: ALL_VOICES.includes(voice) ? voice : "kavitha",
    intro_en: text(fd, "intro_en", 500),
    intro_te: text(fd, "intro_te", 500),
    intro_hi: text(fd, "intro_hi", 500),
    avatar: text(fd, "avatar", 16) || "🧑‍🏫",
    active: fd.get("active") === "on",
    position: Number.parseInt(text(fd, "position", 4), 10) || 0,
  };
  if (!row.name) done(PAGE, "The tutor's name can't be empty.");
  const { error } = id
    ? await supabase.from("tutors").update(row).eq("id", id)
    : await supabase.from("tutors").insert(row);
  if (error) console.error("saveTutor failed", error);
  done(PAGE, error ? "Couldn't save the tutor. Please try again." : `Saved ${row.name}.`);
}

export async function deleteTutor(fd: FormData) {
  const supabase = await adminClient();
  const { error } = await supabase.from("tutors").delete().eq("id", text(fd, "id", 36));
  if (error) console.error("deleteTutor failed", error);
  done(PAGE, error ? "Couldn't delete the tutor." : "Tutor deleted. Students who had picked them get the first tutor instead.");
}

/** Admins switch every tutor on for students in one go. */
export async function switchOnAllTutors() {
  const supabase = await adminClient();
  const { data, error } = await supabase.from("tutors").update({ active: true }).eq("active", false).select("name");
  if (error) console.error("switchOnAllTutors failed", error);
  done(
    PAGE,
    error
      ? "Couldn't switch the tutors on. Please try again."
      : `Switched on for students: ${(data ?? []).map((t: { name: string }) => t.name).join(", ") || "all tutors were already on"}.`,
  );
}

/** A student (or admin) picks their tutor. */
export async function chooseTutor(fd: FormData) {
  const me = await getProfile();
  if (!me || !canLearn(me)) redirect("/");
  const supabase = await createClient();
  const { error } = await supabase.rpc("choose_tutor", { p_tutor: text(fd, "tutor_id", 36) });
  if (error) console.error("chooseTutor failed", error);
  const back = text(fd, "back", 300);
  done(back.startsWith("/") && !back.startsWith("//") ? back : "/tutors", error ? "Couldn't pick that tutor. Please try again." : undefined);
}

/** Admins throw away a chapter's saved lesson so the tutor writes it again (e.g. after new files). */
export async function rewriteLesson(fd: FormData) {
  const supabase = await adminClient();
  const chapterId = text(fd, "chapter_id", 36);
  const lang = text(fd, "lang", 2);
  const asked = text(fd, "back", 300);
  const back = asked.startsWith("/") && !asked.startsWith("//") ? asked : PAGE;
  if (!isLang(lang)) done(back);
  const { error } = await supabase.from("lessons").delete().eq("chapter_id", chapterId).eq("lang", lang);
  if (error) console.error("rewriteLesson failed", error);
  done(back, error ? "Couldn't clear the lesson." : "The tutor will write this lesson again the next time it's opened.");
}

/** On a chapter page: the student picks a tutor and a language, then the lesson opens with them. Both are remembered. */
export async function startLesson(fd: FormData) {
  const me = await getProfile();
  if (!me || !canLearn(me)) redirect("/");
  const tutorId = text(fd, "tutor_id", 36);
  const lang = text(fd, "lang", 2);
  const path = text(fd, "chapter_path", 120);
  if (!/^\/learn\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/i.test(path)) redirect("/home");
  if (!isLang(lang)) redirect(path);
  // No tutor to pick (none switched on yet): the chapter page explains that.
  if (!/^[0-9a-f-]{36}$/i.test(tutorId)) redirect(path);
  const supabase = await createClient();
  const [{ error }, jar] = await Promise.all([supabase.rpc("choose_tutor", { p_tutor: tutorId }), cookies()]);
  if (error) console.error("startLesson choose_tutor failed", error);
  jar.set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  redirect(`${path}?tutor=${tutorId}&lang=${lang}`);
}

/**
 * Admins send the lessons they picked (chapters and languages) to be written ahead of time at half price.
 * Only what was ticked is sent; lessons already written or on their way are skipped.
 * Lessons are saved when the Tutors tab is opened after they're ready (usually within an hour).
 */
export async function prepareLessons(fd: FormData) {
  const me = await getProfile();
  if (me?.role !== "admin") redirect("/");
  const langs = LANGS.filter((l) => fd.getAll("lang").includes(l));
  const ticked = new Set(fd.getAll("chapter").map(String));
  if (!langs.length || !ticked.size) done(PAGE, "Tick at least one language and one chapter.");
  if (!isAiConfigured || !isServiceConfigured) done(PAGE, "The tutors aren't set up yet (see the setup list on this page).");

  const supabase = await createClient();
  const [curriculum, { data: written }, status] = await Promise.all([
    getCurriculum(),
    supabase.from("lessons").select("chapter_id, lang").eq("model", LESSON_TAG).returns<{ chapter_id: string; lang: Lang }[]>(),
    collectPrepared(),
  ]);
  const have = new Set((written ?? []).map((l) => lessonId(l.chapter_id, l.lang)));
  const items = curriculum
    .flatMap((g) => g.subjects.flatMap((s) => s.chapters))
    .filter((c) => ticked.has(c.id))
    .flatMap((c) => langs.map((lang) => ({ chapterId: c.id, lang })))
    .filter(({ chapterId, lang }) => !have.has(lessonId(chapterId, lang)) && !status.queued.has(lessonId(chapterId, lang)));
  if (!items.length) done(PAGE, "Everything you ticked is already written or on its way.");

  const result = await startPreparing(items, me.email);
  if ("problem" in result) done(PAGE, `Couldn't start preparing the lessons. ${result.problem}`);
  done(
    PAGE,
    `Sent ${result.sent} lesson${result.sent === 1 ? "" : "s"} to be written. They're usually ready within an hour (at most 24 hours). Open this tab again later to save them.`,
  );
}
