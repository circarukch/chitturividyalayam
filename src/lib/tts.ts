import "server-only";
import { forVoice } from "@/lib/script";
import { LANG_CODE, type Lang } from "@/lib/tutors";
import { createServiceClient } from "@/lib/supabase/admin";
import { logVoice, type UsageContext } from "@/lib/usage/log";

const SARVAM_URL = "https://api.sarvam.ai/text-to-speech";
export const TTS_MODEL = "bulbul:v3";

/**
 * How every recording is made. The same for every part of every lesson, so a tutor sounds like the same
 * person, at the same speed, from start to finish.
 *  - temperature: how much the voice is allowed to vary. Sarvam's default (0.6) lets each part come out a
 *    little different, which students hear as the voice and speed changing. A low value keeps it steady.
 *  - pace: Sarvam suggests 0.8 to 0.9 for teaching.
 */
export type VoiceStyle = { model: string; pace: number; temperature: number };
export const STEADY: VoiceStyle = { model: TTS_MODEL, pace: 0.9, temperature: 0.3 };
const BUCKET = "tutor-audio";

export const isVoiceConfigured = Boolean(process.env.SARVAM_API_KEY);

/** A refusal from Sarvam, with its HTTP status (0 when Sarvam couldn't be reached). */
export class VoiceError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** A plain-English line for the admin about a voice failure, or null for a short outage that clears by itself. */
export function voiceProblemForAdmin(err: unknown): string | null {
  if (!(err instanceof VoiceError)) return null; // storage hiccups and the like
  const said = err.message.slice(0, 300);
  if (err.status === 401 || err.status === 403)
    return `Sarvam AI did not accept the key or the account has no credit left. Check SARVAM_API_KEY in Vercel and the credits in the Sarvam dashboard. (Sarvam said: ${said})`;
  if (err.status === 402 || err.status === 429)
    return `Sarvam AI refused because of the account's credits or limits. Top up or upgrade in the Sarvam dashboard. (Sarvam said: ${said})`;
  if (err.status === 0 || err.status >= 500) return null;
  return `Sarvam AI couldn't make the recording. (Sarvam said: ${said})`;
}

/** Records one piece of speech with Sarvam and returns MP3 bytes. */
export async function synthesize(text: string, voice: string, lang: Lang, style: VoiceStyle = STEADY, clean = true): Promise<Uint8Array> {
  const dict = process.env.SARVAM_DICT_ID?.trim();
  const res = await fetch(SARVAM_URL, {
    signal: AbortSignal.timeout(45_000),
    method: "POST",
    headers: { "Content-Type": "application/json", "api-subscription-key": process.env.SARVAM_API_KEY ?? "" },
    body: JSON.stringify({
      text: clean ? forVoice(text, lang) : text,
      model: style.model,
      speaker: voice,
      language_code: LANG_CODE[lang],
      pace: style.pace,
      temperature: style.temperature,
      pitch: 0,
      loudness: 1,
      speech_sample_rate: 24000,
      output_audio_codec: "mp3",
      enable_preprocessing: true,
      ...(dict && /^p_[0-9a-f]{8}$/.test(dict) ? { dict_id: dict } : {}),
    }),
  });
  if (!res.ok) throw new VoiceError(res.status, `Sarvam ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
  const data = (await res.json()) as { audios?: string[] };
  const parts = (data.audios ?? []).map((a) => Buffer.from(a, "base64"));
  if (!parts.length) throw new Error("Sarvam returned no audio");
  return new Uint8Array(Buffer.concat(parts));
}

/**
 * A short-lived link to the recording of `text` in `voice`. Each recording is made once and kept
 * in private storage at `path`, so replaying a lesson costs nothing. New recordings are logged with `usage`.
 */
export async function speechUrl(
  path: string,
  text: string,
  voice: string,
  lang: Lang,
  usage?: UsageContext,
  style: VoiceStyle = STEADY,
  clean = true,
): Promise<string> {
  const storage = createServiceClient().storage.from(BUCKET);
  const existing = await storage.createSignedUrl(path, 60 * 60);
  if (existing.data?.signedUrl) return existing.data.signedUrl;

  const audio = await synthesize(text, voice, lang, style, clean);
  if (usage) await logVoice(text.length, voice, usage, style.model);
  const up = await storage.upload(path, audio, { contentType: "audio/mpeg", upsert: true });
  if (up.error) throw up.error;
  const signed = await storage.createSignedUrl(path, 60 * 60);
  if (!signed.data?.signedUrl) throw signed.error ?? new Error("no signed url");
  return signed.data.signedUrl;
}
