import type { Metadata } from "next";
import { TopBar } from "@/components/TopBar";
import { requireProfile } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Home" };

export default async function StudentHome() {
  const profile = await requireProfile((p) => p.role === "student" && p.status === "approved");
  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar email={profile.email} />
      <main className="mx-auto max-w-5xl px-4 py-10">
        <h1 className="text-2xl font-bold sm:text-3xl">Welcome 👋</h1>
        <p className="mt-2 text-slate-600">Your account is approved. Lessons and tests will appear here soon.</p>
      </main>
    </div>
  );
}
