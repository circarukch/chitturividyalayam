import type { Metadata } from "next";
import Link from "next/link";
import { LogoutButton } from "@/components/LogoutButton";
import { SplitScreen } from "@/components/SplitScreen";
import { StudentDetailsForm } from "@/components/StudentDetailsForm";
import { ConsentShare } from "@/components/ConsentShare";
import { consentMessage, consentUrl, hasConsent, latestConsents, relationLabel, whatsappNumber } from "@/lib/consent";
import { createClient, requireProfile } from "@/lib/supabase/server";
import { DETAIL_COLUMNS, formatMobile, hasDetails, type StudentDetails } from "@/lib/student-details";

export const metadata: Metadata = { title: "Waiting for approval" };

export default async function PendingPage({ searchParams }: PageProps<"/pending">) {
  const profile = await requireProfile((p) => p.role === "student" && p.status !== "approved");
  const { edit } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select(DETAIL_COLUMNS).eq("id", profile.id).single<StudentDetails>();
  const details = data ?? ({} as Partial<StudentDetails>);
  const rejected = profile.status === "rejected";
  const filled = hasDetails(details);

  // First visit after confirming the email, or the student chose to edit.
  if (!filled || edit !== undefined) {
    return (
      <SplitScreen>
        <h2 className="text-2xl font-bold">{filled ? "Edit your details" : "Tell us about you"}</h2>
        <p className="mt-2 text-slate-600">
          {filled
            ? rejected
              ? "Fix anything that's wrong and save. Your sign-up goes back to the admin to check again."
              : "Fix anything that's wrong and save. The admin sees your latest details."
            : "An admin checks these details before approving your account. Please fill in everything."}
        </p>
        <p className="mt-1 break-all text-sm text-slate-500">{profile.email}</p>
        <StudentDetailsForm
          editing={filled}
          idName={details.school_id_name ?? (details.school_id_path ? "ID card" : null)}
          initial={{
            student_name: details.student_name ?? "",
            parent_name: details.parent_name ?? "",
            parent_mobile: details.parent_mobile ?? "",
            school_name: details.school_name ?? "",
          }}
        />
        <LogoutButton className="mt-6" />
      </SplitScreen>
    );
  }

  const [{ data: tokenRow }, consents] = await Promise.all([
    supabase.from("profiles").select("consent_token").eq("id", profile.id).single<{ consent_token: string }>(),
    latestConsents([profile.id]),
  ]);
  const consent = consents.get(profile.id);
  const consented = hasConsent(consent);
  const link = tokenRow ? await consentUrl(tokenRow.consent_token) : null;

  const rows = [
    ["Student name", details.student_name],
    ["Parent name", details.parent_name],
    ["Parent mobile", formatMobile(details.parent_mobile)],
    ["Current school", details.school_name],
  ];

  return (
    <SplitScreen>
      <div aria-hidden className="text-5xl">{rejected ? "🚫" : "⏳"}</div>
      <h2 className="mt-4 text-2xl font-bold">{rejected ? "Sign-up not approved" : "Waiting for approval"}</h2>
      <p className="mt-2 text-slate-600">
        {rejected
          ? "Your sign-up wasn't approved. If a detail was wrong, edit it below to send it for approval again, or contact the school."
          : "Thanks for signing up. An admin will check your details soon. Log in again later to see if it's approved."}
      </p>
      {link && (
        <section
          className={`mt-6 rounded-2xl border p-4 ${consented ? "border-green-200 bg-green-50" : "border-orange-200 bg-orange-50"}`}
        >
          {consented && consent ? (
            <p className="font-semibold text-green-900">
              ✅ Parent consent given by {consent.parent_name} ({relationLabel(consent.relation).toLowerCase()})
            </p>
          ) : (
            <>
              <p className="font-semibold text-accent-dark">Next: ask your parent to give consent</p>
              <p className="mt-1 text-sm text-slate-700">
                {consent?.withdrawn_at
                  ? "Your parent withdrew their consent. Ask them to open the link again if they want you to use the site."
                  : "Because you are under 18, a parent or guardian must agree before you can use the site. Send them this link:"}
              </p>
              <p lang="te" className="mt-1 text-sm text-slate-600">
                మీ తల్లిదండ్రులకు ఈ లింక్ పంపి, అనుమతి ఇవ్వమని అడగండి.
              </p>
              <ConsentShare
                url={link}
                whatsapp={whatsappNumber(details.parent_mobile)}
                message={consentMessage(details.student_name ?? "Your child", link)}
              />
            </>
          )}
        </section>
      )}
      <dl className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 px-4 py-2.5">
            <dt className="shrink-0 text-slate-500">{k}</dt>
            <dd className="break-words text-right font-medium">{v}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 px-4 py-2.5">
          <dt className="shrink-0 text-slate-500">School ID card</dt>
          <dd className="text-right">
            <a href={`/school-id/${profile.id}`} target="_blank" rel="noopener" className="font-medium text-brand hover:underline">
              View
            </a>
          </dd>
        </div>
      </dl>
      <Link
        href="/pending?edit"
        className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-orange-50 font-semibold text-accent-dark ring-1 ring-orange-200 hover:bg-orange-100"
      >
        <span aria-hidden>✏️</span> Edit my details
      </Link>
      <p className="mt-4 break-all text-sm text-slate-500">{profile.email}</p>
      <LogoutButton className="mt-4" />
    </SplitScreen>
  );
}
