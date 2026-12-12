"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getProfile } from "@/lib/supabase/server";

const PAGE = "/admin/usage";

function done(message: string): never {
  revalidatePath(PAGE);
  redirect(`${PAGE}?msg=${encodeURIComponent(message)}`);
}

async function adminClient() {
  const me = await getProfile();
  if (me?.role !== "admin") redirect("/");
  return createClient();
}

/** "1,234.50", "₹ 500", "$20" all read as numbers. */
const amountOf = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n >= 0 && n < 100_000_000 ? Math.round(n * 100) / 100 : null;
};

/** Saves the balance an admin read on the Anthropic or Sarvam dashboard, or a top-up they bought. */
export async function saveCredit(fd: FormData) {
  const supabase = await adminClient();
  const service = fd.get("service") === "voice" ? "voice" : "claude";
  const kind = fd.get("kind") === "topup" ? "topup" : "balance";
  const amount = amountOf(fd.get("amount"));
  if (amount === null || String(fd.get("amount") ?? "").trim() === "") done("Type the amount as a number, for example 25.50.");
  const { error } = await supabase
    .from("ai_credits")
    .insert({ service, kind, amount, note: String(fd.get("note") ?? "").trim().slice(0, 200) });
  if (error) {
    console.error("saving credit failed", error);
    done("Couldn't save that. If this tab is new, run usage.sql in Supabase first.");
  }
  const what = service === "claude" ? "Anthropic (Claude)" : "Sarvam AI";
  done(kind === "balance" ? `Saved: ${what} balance is now counted from this amount.` : `Saved: ${what} top-up added.`);
}

export async function deleteCredit(fd: FormData) {
  const supabase = await adminClient();
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id)) done("Nothing to remove.");
  const { error } = await supabase.from("ai_credits").delete().eq("id", id);
  if (error) console.error("deleting credit failed", error);
  done(error ? "Couldn't remove that entry." : "Removed.");
}

export async function saveRate(fd: FormData) {
  const supabase = await adminClient();
  const rate = amountOf(fd.get("rate"));
  if (!rate || rate < 1 || rate > 999) done("Type the rate as rupees for one US dollar, for example 90.");
  const { error } = await supabase.from("usage_settings").update({ usd_to_inr: rate, updated_at: new Date().toISOString() }).eq("id", 1);
  if (error) console.error("saving rate failed", error);
  done(error ? "Couldn't save the rate." : `Saved: US$1 = ₹${rate}.`);
}
