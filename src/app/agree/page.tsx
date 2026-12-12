import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AgreeTermsForm } from "@/components/AgreeTermsForm";
import { LogoutButton } from "@/components/LogoutButton";
import { SplitScreen } from "@/components/SplitScreen";
import { getProfile, hasAgreedToTerms, homeFor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Terms and Conditions" };

/** Asked once, after log in, of anyone who hasn't agreed to the current terms yet. */
export default async function AgreePage() {
  const profile = await getProfile();
  if (!profile) redirect("/");
  if (await hasAgreedToTerms()) redirect(homeFor(profile));
  return (
    <SplitScreen>
      <h2 className="text-2xl font-bold">Before you continue</h2>
      <p className="mt-2 text-slate-600">
        Please read our Terms and Conditions and tick the box to agree. We ask this once, and again only if the terms change.
      </p>
      <p className="mt-1 break-all text-sm text-slate-500">{profile.email}</p>
      <AgreeTermsForm />
      <LogoutButton className="mt-6" />
    </SplitScreen>
  );
}
