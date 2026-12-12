import { getClient, isAiConfigured, MODEL } from "@/lib/ai/client";
import { aiProblemForAdmin } from "@/lib/ai/errors";
import { getProfile } from "@/lib/supabase/server";
import { createServiceClient, isServiceConfigured } from "@/lib/supabase/admin";
import { isVoiceConfigured, synthesize, voiceProblemForAdmin } from "@/lib/tts";
import { clearProblem } from "@/lib/tutor-status";
import { json } from "@/lib/tutor-server";
import { logClaude, logVoice } from "@/lib/usage/log";

export const maxDuration = 60;

export type CheckResult = { ok: boolean; message: string };

/** Admins: makes one tiny request to Claude and one to Sarvam, to see if the tutors can work right now. */
export async function POST() {
  const me = await getProfile();
  if (me?.role !== "admin") return json({ error: "admins-only" }, 403);

  const claude = async (): Promise<CheckResult> => {
    if (!isAiConfigured) return { ok: false, message: "ANTHROPIC_API_KEY is not set in Vercel." };
    try {
      const reply = await getClient().messages.create({
        model: MODEL,
        max_tokens: 1024,
        output_config: { effort: "low" },
        messages: [{ role: "user", content: "Reply with just the word OK." }],
      });
      await logClaude(reply, { activity: "tutor_check", paidFor: "admin", userId: me.id });
      await clearProblem("claude");
      return { ok: true, message: "Working. Lessons and answers can be written." };
    } catch (err) {
      console.error("tutor check: Claude failed", err);
      return { ok: false, message: aiProblemForAdmin(err) };
    }
  };
  const voice = async (): Promise<CheckResult> => {
    if (!isVoiceConfigured) return { ok: false, message: "SARVAM_API_KEY is not set in Vercel, so the tutors can't speak." };
    try {
      await synthesize("Hello.", "kavitha", "en");
      await logVoice("Hello.".length, "kavitha", { activity: "tutor_check", paidFor: "admin", userId: me.id });
      await clearProblem("voice");
      return { ok: true, message: "Working. The tutors can speak." };
    } catch (err) {
      console.error("tutor check: Sarvam failed", err);
      return { ok: false, message: voiceProblemForAdmin(err) ?? "Sarvam AI couldn't be reached just now. Try again in a few minutes." };
    }
  };
  /** Reads the tutors with the server's own key: proves the key works, and shows what students can pick. */
  const database = async (): Promise<{ storage: CheckResult; students: CheckResult }> => {
    if (!isServiceConfigured) {
      const off = { ok: false, message: "SUPABASE_SECRET_KEY is not set in Vercel, so lessons can't be saved." };
      return { storage: off, students: { ok: false, message: "Can't check until SUPABASE_SECRET_KEY is set." } };
    }
    const { data, error } = await createServiceClient().from("tutors").select("name, active").order("position").returns<{ name: string; active: boolean }[]>();
    if (error || !data) {
      console.error("tutor check: reading tutors with the secret key failed", error);
      const bad = {
        ok: false,
        message: `SUPABASE_SECRET_KEY in Vercel doesn't work, so lessons and recordings can't be saved. Copy the secret key again from Supabase (Project Settings, API Keys) into Vercel and redeploy. (Supabase said: ${error?.message ?? "nothing"})`,
      };
      return { storage: bad, students: { ok: false, message: "Can't check until SUPABASE_SECRET_KEY works." } };
    }
    const on = data.filter((t) => t.active).map((t) => t.name);
    const off = data.filter((t) => !t.active).map((t) => t.name);
    return {
      storage: { ok: true, message: "Working. Lessons and recordings can be saved." },
      students: on.length
        ? { ok: true, message: `Students can choose: ${on.join(", ")}.${off.length ? ` Hidden from students: ${off.join(", ")}.` : ""}` }
        : {
            ok: false,
            message: data.length
              ? `No tutor is switched on, so students see "No tutor is switched on yet". Hidden: ${off.join(", ")}. Press "Switch on all tutors for students" at the top of this page.`
              : "There are no tutors. Add one at the bottom of this page.",
          },
    };
  };

  const [c, v, { storage, students }] = await Promise.all([claude(), voice(), database()]);
  return json({ claude: c, voice: v, storage, students });
}
