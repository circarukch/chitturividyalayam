import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { SplitScreen } from "@/components/SplitScreen";
import { isAuthConfigured } from "@/lib/supabase/config";
import { getProfile, homeFor } from "@/lib/supabase/server";

export default async function Home({ searchParams }: PageProps<"/">) {
  const { error } = await searchParams;
  if (isAuthConfigured) {
    const profile = await getProfile();
    if (profile) redirect(homeFor(profile));
  }
  return (
    <SplitScreen>
      {error === "link" && (
        <p role="alert" className="mb-6 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          That login link has expired or was opened in a different browser. Please ask for a new one.
        </p>
      )}
      <AuthForm />
    </SplitScreen>
  );
}
