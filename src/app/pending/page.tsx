import type { Metadata } from "next";
import { LogoutButton } from "@/components/LogoutButton";
import { SplitScreen } from "@/components/SplitScreen";
import { requireProfile } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Waiting for approval" };

export default async function PendingPage() {
  const profile = await requireProfile((p) => p.role === "student" && p.status !== "approved");
  const rejected = profile.status === "rejected";

  return (
    <SplitScreen>
      <div aria-hidden className="text-5xl">{rejected ? "🚫" : "⏳"}</div>
      <h2 className="mt-4 text-2xl font-bold">{rejected ? "Sign-up not approved" : "Waiting for approval"}</h2>
      <p className="mt-2 text-slate-600">
        {rejected
          ? "Your sign-up wasn't approved. Please contact the school if you think this is a mistake."
          : "Thanks for signing up. An admin will check your account soon. Log in again later to see if it's approved."}
      </p>
      <p className="mt-4 break-all text-sm text-slate-500">{profile.email}</p>
      <LogoutButton className="mt-6" />
    </SplitScreen>
  );
}
