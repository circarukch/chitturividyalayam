import "server-only";
import type { Lang } from "@/lib/tutors";
import { createServiceClient } from "@/lib/supabase/admin";

const SARVAM_URL = "https://api.sarvam.ai/text-to-speech";
export const TTS_MODEL = "bulbul:v3";
const BUCKET = "tutor-audio";

export const isVoiceConfigured = Boolean(process.env.SARVAM_API_KEY);

/** Records one piece of speech with Sarvam and returns MP3 bytes. */
async function synthesize(text: string, voice: string, lang: Lang): Promise<Uint8Array> {
  const res = await fetch(SARVAM_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "api-subscription-key": process.env.SARVAM_API_KEY ?? "" },
    body: JSON.stringify({
      text,
      model: TTS_MODEL,
      speaker: voice,
      language_code: lang === "te" ? "te-IN" : "en-IN",
      pace: 0.95,
      speech_sample_rate: 24000,
      output_audio_codec: "mp3",
      enable_preprocessing: true,
    }),
  });
  if (!res.ok) throw new Error(`Sarvam ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { audios?: string[] };
  const parts = (data.audios ?? []).map((a) => Buffer.from(a, "base64"));
  if (!parts.length) throw new Error("Sarvam returned no audio");
  return new Uint8Array(Buffer.concat(parts));
}

/**
 * A short-lived link to the recording of `text` in `voice`. Each recording is made once and kept
 * in private storage at `path`, so replaying a lesson costs nothing.
 */
export async function speechUrl(path: string, text: string, voice: string, lang: Lang): Promise<string> {
  const storage = createServiceClient().storage.from(BUCKET);
  const existing = await storage.createSignedUrl(path, 60 * 60);
  if (existing.data?.signedUrl) return existing.data.signedUrl;

  const audio = await synthesize(text, voice, lang);
  const up = await storage.upload(path, audio, { contentType: "audio/mpeg", upsert: true });
  if (up.error) throw up.error;
  const signed = await storage.createSignedUrl(path, 60 * 60);
  if (!signed.data?.signedUrl) throw signed.error ?? new Error("no signed url");
  return signed.data.signedUrl;
}
