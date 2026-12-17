import { NextResponse, type NextRequest } from "next/server";
import { fingerprint, lessonAudioFolder, pieceSpeech, speechPieces, VOICE_VERSION } from "@/lib/speech";
import { createClient } from "@/lib/supabase/server";
import { STEADY, speechUrl, voiceProblemForAdmin, type VoiceStyle } from "@/lib/tts";
import { LAB_PASSAGE, LAB_VOICES, type LabSetting } from "@/lib/voice-lab";
import { reportProblem } from "@/lib/tutor-status";
import { getTutor, json, listener, savedLessonRow, setup } from "@/lib/tutor-server";
import { isBreakLength } from "@/lib/lesson-breaks";
import { ALL_VOICES, breakLine, isLang, lessonGreeting, tutorIntro, VOICE_SAMPLE, type Lang } from "@/lib/tutors";
import { payer, type UsageContext } from "@/lib/usage/log";

export const maxDuration = 60;

/**
 * Plays one piece of a tutor's speech: sends the browser to a short-lived link to the recording,
 * recording it first if this is the first time anyone has asked for it.
 *
 *   ?kind=lesson&chapter=…&lang=en&tutor=…&part=0
 *   ?kind=answer&id=…&part=0
 *   ?kind=intro&tutor=…&lang=te
 *   ?kind=greeting&tutor=…&lang=te[&back=1]   (hello to the signed-in student by name, before a lesson)
 *   ?kind=break&tutor=…&lang=te&secs=60   (the tutor announcing a short break between topics)
 *   ?kind=voice&voice=kavitha&lang=en   (admins, Principal and Teachers, to try a voice)
 *   ?kind=lab&setting=steady&voice=kavitha&lang=te   (admins, Principal and Teachers, to compare voice settings)
 */
export async function GET(request: NextRequest) {
  const me = await listener();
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
  let style: VoiceStyle = STEADY;
  const who = { paidFor: payer(me), userId: me.id };

  const kind = q.get("kind");
  switch (kind) {
    case "lesson": {
      const chapter = q.get("chapter") ?? "";
      if (!isLang(lang)) break;
      const [tutor, saved] = await Promise.all([getTutor(q.get("tutor") ?? ""), savedLessonRow(chapter, lang)]);
      if (!tutor || !saved) break;
      text = pieceSpeech(speechPieces(saved.body, saved.units)[part] ?? "");
      voice = tutor.voice;
      path = `${lessonAudioFolder(chapter, lang, saved.body, voice, saved.units)}/${part}.mp3`;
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
      text = pieceSpeech(speechPieces(data.answer)[part] ?? "");
      voice = tutor.voice;
      speakLang = data.lang;
      path = `answers/${id}/${fingerprint(data.answer)}/${voice}-${VOICE_VERSION}/${part}.mp3`;
      usage = { ...who, activity: "voice_answer", chapterId: data.chapter_id, lang: data.lang, tutorId: tutor.id };
      break;
    }
    case "intro": {
      const tutor = await getTutor(q.get("tutor") ?? "");
      if (!tutor) break;
      text = tutorIntro(tutor, speakLang);
      voice = tutor.voice;
      path = `intros/${voice}-${VOICE_VERSION}/${speakLang}/${fingerprint(text)}.mp3`;
      usage = { ...who, activity: "voice_intro", lang: speakLang, tutorId: tutor.id };
      break;
    }
    case "greeting": {
      const tutor = await getTutor(q.get("tutor") ?? "");
      if (!tutor) break;
      // The name comes from the login, never from the link.
      text = lessonGreeting(tutor, speakLang, me.name, q.get("back") === "1");
      voice = tutor.voice;
      path = `greetings/${voice}-${VOICE_VERSION}/${speakLang}/${fingerprint(text)}.mp3`;
      usage = { ...who, activity: "voice_greeting", lang: speakLang, tutorId: tutor.id };
      break;
    }
    case "break": {
      // The tutor announcing a short break between topics: the same words for everyone.
      const tutor = await getTutor(q.get("tutor") ?? "");
      const seconds = Number(q.get("secs"));
      if (!tutor || !isBreakLength(seconds)) break;
      text = breakLine(speakLang, seconds);
      voice = tutor.voice;
      path = `breaks/${voice}-${VOICE_VERSION}/${speakLang}/${fingerprint(text)}.mp3`;
      usage = { ...who, activity: "voice_break", lang: speakLang, tutorId: tutor.id };
      break;
    }
    case "voice": {
      const v = q.get("voice") ?? "";
      if (me.role === "student" || !ALL_VOICES.includes(v)) break;
      text = VOICE_SAMPLE[speakLang];
      voice = v;
      path = `voices/${voice}-${VOICE_VERSION}/${speakLang}-${fingerprint(text)}.mp3`;
      usage = { ...who, activity: "voice_sample", lang: speakLang };
      break;
    }
    case "lab": {
      const setting = q.get("setting") as LabSetting;
      const v = q.get("voice") ?? "";
      if (me.role === "student" || !(setting in LAB_VOICES) || !LAB_VOICES[setting][speakLang].includes(v)) break;
      text = LAB_PASSAGE[speakLang];
      voice = v;
      style = setting === "v4" ? { ...STEADY, model: "bulbul:v4-flash" } : STEADY;
      path = `lab/${setting}-${VOICE_VERSION}/${voice}/${speakLang}-${fingerprint(text)}.mp3`;
      usage = { ...who, activity: "voice_sample", lang: speakLang };
      break;
    }
  }
  if (!text || !voice || !path) return json({ error: "not-found" }, 404);

  try {
    const url = await speechUrl(path, text, voice, speakLang, usage, style);
    // A lesson part's link stays the same for an hour, so the browser may reuse it. Hellos and samples can change
    // whenever an admin edits a tutor, so the browser must ask again every time and always gets the current wording.
    const fixed = kind === "lesson" || kind === "answer" || kind === "break";
    return NextResponse.redirect(url, { headers: { "Cache-Control": fixed ? "private, max-age=3000" : "no-store" } });
  } catch (err) {
    console.error("speech failed", err);
    const forAdmin = voiceProblemForAdmin(err);
    if (forAdmin) await reportProblem("voice", forAdmin);
    return json({ error: "voice-failed" }, 502);
  }
}
