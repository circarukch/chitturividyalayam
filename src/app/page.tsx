import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { SplitScreen } from "@/components/SplitScreen";
import { isAuthConfigured } from "@/lib/supabase/config";
import { getProfile, homeFor } from "@/lib/supabase/server";

export default async function Home() {
  if (isAuthConfigured) {
    const profile = await getProfile();
    if (profile) redirect(homeFor(profile));
  }
  return (
    <SplitScreen>
      <AuthForm />
    </SplitScreen>
  );
}
