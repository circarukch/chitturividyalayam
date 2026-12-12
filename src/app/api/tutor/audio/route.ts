import { NextResponse, type NextRequest } from "next/server";
import { fingerprint, pieceText, speechPieces } from "@/lib/speech";
import { createClient } from "@/lib/supabase/server";
import { speechUrl, voiceProblemForAdmin } from "@/lib/tts";
import { reportProblem } from "@/lib/tutor-status";
import { getTutor, json, learner, savedLesson, setup } from "@/lib/tutor-server";
<<<<<<< HEAD
import { ALL_VOICES, isLang, tutorIntro, VOICE_SAMPLE, type Lang } from "@/lib/tutors";
import { payer, type UsageContext } from "@/lib/usage/log";
=======
import { ALL_VOICES, isLang, lessonGreeting, tutorIntro, VOICE_SAMPLE, type Lang } from "@/lib/tutors";
>>>>>>> origin/main

export const maxDuration = 60;

/**
 * Plays one piece of a tutor's speech: sends the browser to a short-lived link to the recording,
 * recording it first if this is the first time anyone has asked for it.
 *
 *   ?kind=lesson&chapter=…&lang=en&tutor=…&part=0
 *   ?kind=answer&id=…&part=0
 *   ?kind=intro&tutor=…&lang=te
 *   ?kind=greeting&tutor=…&lang=te[&back=1]   (hello to the signed-in student by name, before a lesson)
 *   ?kind=voice&voice=kavitha&lang=en   (admins, to try a voice)
 */
export async function GET(request: NextRequest) {
  const me = await learner();
  if (!me) return json({ error: "login-required" }, 401);
  if (!setup.voice || !setup.storage) return json({ error: "not-configured" }, 503);

  const q = request.nextUrl.searchParams;
  const part = Math.max(0, Number.parseInt(q.get("part") ?? "0", 10) || 0);
  const lang = q.get("lang");

  let text: string | undefined;
  let voice: string | undefined;
  let path: string | undefined;
  let speakLang: Lang = isLang(lang) ? lang : "en";
  let usage: UsageContext | undefined;
  const who = { paidFor: payer(me), userId: me.id };

  switch (q.get("kind")) {
    case "lesson": {
      const chapter = q.get("chapter") ?? "";
      if (!isLang(lang)) break;
      const [tutor, body] = await Promise.all([getTutor(q.get("tutor") ?? ""), savedLesson(chapter, lang)]);
      if (!tutor || !body) break;
      text = pieceText(speechPieces(body)[part] ?? "");
      voice = tutor.voice;
      path = `lessons/${chapter}/${lang}/${fingerprint(body)}/${voice}/${part}.mp3`;
      usage = { ...who, activity: "voice_lesson", chapterId: chapter, lang, tutorId: tutor.id };
      break;
    }
    case "answer": {
      const id = q.get("id") ?? "";
      if (!/^[0-9a-f-]{36}$/i.test(id)) break;
      const supabase = await createClient();
      const { data } = await supabase
        .from("tutor_questions")
        .select("answer, lang, tutor_id, chapter_id")
        .eq("id", id)
        .maybeSingle<{ answer: string; lang: Lang; tutor_id: string | null; chapter_id: string }>();
      const tutor = data?.tutor_id ? await getTutor(data.tutor_id) : null;
      if (!data?.answer || !tutor) break;
      text = pieceText(speechPieces(data.answer)[part] ?? "");
      voice = tutor.voice;
      speakLang = data.lang;
      path = `answers/${id}/${fingerprint(data.answer)}/${voice}/${part}.mp3`;
      usage = { ...who, activity: "voice_answer", chapterId: data.chapter_id, lang: data.lang, tutorId: tutor.id };
      break;
    }
    case "intro": {
      const tutor = await getTutor(q.get("tutor") ?? "");
      if (!tutor) break;
      text = tutorIntro(tutor, speakLang);
      voice = tutor.voice;
      path = `intros/${voice}/${speakLang}/${fingerprint(text)}.mp3`;
      usage = { ...who, activity: "voice_intro", lang: speakLang, tutorId: tutor.id };
      break;
    }
    case "greeting": {
      const tutor = await getTutor(q.get("tutor") ?? "");
      if (!tutor) break;
      // The name comes from the login, never from the link.
      text = lessonGreeting(tutor, speakLang, me.name, q.get("back") === "1");
      voice = tutor.voice;
      path = `greetings/${voice}/${speakLang}/${fingerprint(text)}.mp3`;
      usage = { ...who, activity: "voice_greeting", lang: speakLang, tutorId: tutor.id };
      break;
    }
    case "voice": {
      const v = q.get("voice") ?? "";
      if (me.role !== "admin" || !ALL_VOICES.includes(v)) break;
      text = VOICE_SAMPLE[speakLang];
      voice = v;
      path = `voices/${voice}/${speakLang}-${fingerprint(text)}.mp3`;
      usage = { ...who, activity: "voice_sample", lang: speakLang };
      break;
    }
  }
  if (!text || !voice || !path) return json({ error: "not-found" }, 404);

  try {
    return NextResponse.redirect(await speechUrl(path, text, voice, speakLang, usage), { headers: { "Cache-Control": "private, max-age=3000" } });
  } catch (err) {
    console.error("speech failed", err);
    const forAdmin = voiceProblemForAdmin(err);
    if (forAdmin) await reportProblem("voice", forAdmin);
    return json({ error: "voice-failed" }, 502);
  }
}
