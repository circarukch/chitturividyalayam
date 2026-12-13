import "server-only";
import { lessonAudioFolder, speechPieces } from "@/lib/speech";
import { createServiceClient, isServiceConfigured } from "@/lib/supabase/admin";
import type { Lang } from "@/lib/tutors";

/** How much of one lesson has been recorded in one voice. */
export type VoiceProgress = { voice: string; recorded: number; parts: number };

/**
 * For each saved lesson, counts the recordings already in the "tutor-audio" bucket for each voice.
 * A lesson is spoken in parts; each part is recorded the first time any student plays it, then saved,
 * so a lesson is fully recorded once every part has been played once.
 * Keyed by `${chapterId}_${lang}`.
 */
export async function voiceStatus(
  lessons: { chapter_id: string; lang: Lang; body: string; speech_units?: boolean | null }[],
  voices: string[],
): Promise<Map<string, VoiceProgress[]>> {
  const out = new Map<string, VoiceProgress[]>();
  if (!isServiceConfigured || !voices.length || !lessons.length) return out;
  const storage = createServiceClient().storage.from("tutor-audio");

  const jobs = lessons.flatMap((l) => {
    const units = l.speech_units === true;
    const parts = speechPieces(l.body, units).length;
    return voices.map((voice) => ({ key: `${l.chapter_id}_${l.lang}`, voice, parts, prefix: lessonAudioFolder(l.chapter_id, l.lang, l.body, voice, units) }));
  });

  // A few folders at a time, so a long chapter list doesn't flood storage.
  const results: (VoiceProgress & { key: string })[] = [];
  for (let i = 0; i < jobs.length; i += 8) {
    const batch = await Promise.all(
      jobs.slice(i, i + 8).map(async (j) => {
        const { data, error } = await storage.list(j.prefix, { limit: 1000 });
        if (error) console.error("listing recordings failed", j.prefix, error);
        const recorded = new Set(
          (data ?? [])
            .map((f) => /^(\d+)\.mp3$/.exec(f.name)?.[1])
            .filter((n): n is string => n !== undefined && Number(n) < j.parts),
        ).size;
        return { key: j.key, voice: j.voice, parts: j.parts, recorded };
      }),
    );
    results.push(...batch);
  }
  for (const r of results) out.set(r.key, [...(out.get(r.key) ?? []), { voice: r.voice, recorded: r.recorded, parts: r.parts }]);
  return out;
}
