import type { Metadata } from "next";
import Link from "next/link";
import { login } from "@/app/actions/auth";
import { AuthCard } from "@/components/AuthCard";
import { AuthForm } from "@/components/AuthForm";
import { getDictionary } from "@/lib/i18n/server";
import { isAuthConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { t } = await getDictionary();
  const { next } = await searchParams;

  return (
    <AuthCard title={t.login}>
      {isAuthConfigured ? (
        <>
          <AuthForm
            action={login}
            submitLabel={t.login}
            next={typeof next === "string" ? next : undefined}
            fields={[
              { name: "email", label: t.email, type: "email", autoComplete: "email" },
              { name: "password", label: t.password, type: "password", autoComplete: "current-password" },
            ]}
          />
          <p className="mt-6 text-center text-sm">
            {t.noAccount} <Link href="/signup" className="font-semibold text-brand">{t.signup}</Link>
          </p>
        </>
      ) : (
        <p className="text-slate-600">{t.authNotConfigured}</p>
      )}
    </AuthCard>
  );
}
