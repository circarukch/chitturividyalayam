import type { Metadata } from "next";
import Link from "next/link";
import { signup } from "@/app/actions/auth";
import { AuthCard } from "@/components/AuthCard";
import { AuthForm } from "@/components/AuthForm";
import { getDictionary } from "@/lib/i18n/server";
import { isAuthConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignupPage() {
  const { t } = await getDictionary();

  return (
    <AuthCard title={t.signup}>
      {isAuthConfigured ? (
        <>
          <AuthForm
            action={signup}
            submitLabel={t.signup}
            checkEmailText={t.checkEmail}
            fields={[
              { name: "full_name", label: t.fullName, type: "text", autoComplete: "name" },
              { name: "school", label: t.school, type: "text", autoComplete: "organization", required: false },
              { name: "email", label: t.email, type: "email", autoComplete: "email" },
              { name: "password", label: t.password, type: "password", autoComplete: "new-password" },
            ]}
          />
          <p className="mt-6 text-center text-sm">
            {t.haveAccount} <Link href="/login" className="font-semibold text-brand">{t.login}</Link>
          </p>
        </>
      ) : (
        <p className="text-slate-600">{t.authNotConfigured}</p>
      )}
    </AuthCard>
  );
}
