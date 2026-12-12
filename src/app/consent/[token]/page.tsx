import { SubmitButton } from "@/components/SubmitButton";
import type { Metadata } from "next";
import Image from "next/image";
import { ThemeToggle } from "@/components/ThemeToggle";
import logo from "../../../../public/logo.png";
import { giveConsent, withdrawConsent } from "@/app/actions/consent";
import { CONSENT_COLUMNS, RELATIONS, relationLabel, type Consent } from "@/lib/consent";
import { createServiceClient, isServiceConfigured } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Parent consent", robots: { index: false } };

const field =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30";

type Student = { id: string; student_name: string | null; parent_name: string | null; school_name: string | null };

async function load(token: string) {
  if (!/^[0-9a-f-]{36}$/i.test(token) || !isServiceConfigured) return null;
  const db = createServiceClient();
  const { data: student } = await db
    .from("profiles")
    .select("id, student_name, parent_name, school_name")
    .eq("consent_token", token)
    .eq("role", "student")
    .maybeSingle<Student>();
  if (!student) return null;
  const { data: consent } = await db
    .from("parent_consents")
    .select(CONSENT_COLUMNS)
    .eq("student_id", student.id)
    .order("agreed_at", { ascending: false })
    .limit(1)
    .maybeSingle<Consent>();
  return { student, consent };
}

const when = (t: string) =>
  new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(t));

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-slate-50">
      <main className="mx-auto max-w-2xl px-4 py-8 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 font-bold text-brand-dark">
            <Image src={logo} alt="" width={48} height={48} className="size-12" />
            Chitturi Vidyalayam
          </div>
          <ThemeToggle />
        </div>
        {children}
      </main>
    </div>
  );
}

/** Public page a parent opens from the link their child sends them. */
export default async function ConsentPage({ params, searchParams }: PageProps<"/consent/[token]">) {
  const { token } = await params;
  const { done, withdrawn, error } = await searchParams;
  const found = await load(token);

  if (!found) {
    return (
      <Shell>
        <h1 className="mt-8 text-2xl font-bold">This link isn&apos;t valid</h1>
        <p className="mt-2 text-slate-600">Please ask your child to send the consent link again from their account.</p>
      </Shell>
    );
  }
  const { student, consent } = found;
  const child = student.student_name ?? "your child";
  const active = consent && !consent.withdrawn_at ? consent : null;

  return (
    <Shell>
      <h1 className="mt-8 text-2xl font-bold sm:text-3xl">Parent consent</h1>
      <p lang="te" className="text-lg text-slate-600">తల్లిదండ్రుల అనుమతి</p>

      {typeof error === "string" && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-red-800">{error}</p>
      )}
      {done && active && (
        <p role="status" className="mt-4 rounded-xl bg-green-50 p-4 text-green-900">
          ✅ Thank you! Your consent is saved. The school will now check {child}&apos;s sign-up.
          <span lang="te" className="mt-1 block">ధన్యవాదాలు! మీ అనుమతి నమోదైంది.</span>
        </p>
      )}
      {withdrawn && !active && (
        <p role="status" className="mt-4 rounded-xl bg-amber-50 p-4 text-amber-900">
          Your consent has been withdrawn. {child}&apos;s access is paused, and the school will contact you.
          <span lang="te" className="mt-1 block">మీ అనుమతి ఉపసంహరించబడింది.</span>
        </p>
      )}

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <p>
          <strong>{child}</strong>
          {student.school_name && <> ({student.school_name})</>} has signed up for Chitturi Vidyalayam&apos;s online learning site.
          Because {child} is under 18, we need a parent or guardian to agree before they can use it.
        </p>
        <p lang="te" className="mt-2 text-slate-600">
          {child} చిట్టూరి విద్యాలయం ఆన్‌లైన్ లెర్నింగ్ సైట్‌లో చేరారు. 18 ఏళ్ల లోపు విద్యార్థులు దీనిని ఉపయోగించాలంటే తల్లిదండ్రుల
          లేదా సంరక్షకుల అనుమతి అవసరం.
        </p>

        <h2 className="mt-5 font-semibold">What the site does</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-700">
          <li>Study materials and lessons for each chapter, in English, Telugu or Hindi.</li>
          <li>
            AI tutors (computer programs, not people) explain chapters out loud and answer study questions. Every question is
            checked for safety, and school staff can read them.
          </li>
        </ul>

        <h2 className="mt-5 font-semibold">What we keep about {child}, and why</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-700">
          <li>Email, name, school, school ID card, and your name and mobile number: to check who is signing up and to contact you.</li>
          <li>Questions {child} asks the tutors and the answers: to teach, to keep students safe, and to improve lessons.</li>
          <li>
            Only school staff see these. We do not sell them or use them for advertising. To write answers and voices, questions
            are sent to our AI providers (Anthropic and Sarvam AI).
          </li>
          <li>You can withdraw consent at any time on this page. {child}&apos;s access will then stop.</li>
        </ul>
        <a href="/safety" target="_blank" rel="noopener" className="mt-3 inline-block text-sm font-semibold text-brand underline">
          Read how we keep students safe
        </a>
      </section>

      {active ? (
        <section className="mt-6 rounded-2xl border border-green-200 bg-white p-5">
          <p className="font-semibold text-green-800">
            ✅ Consent given by {active.parent_name} ({relationLabel(active.relation)}) on {when(active.agreed_at)}
            {active.method === "admin" && ", recorded by the school"}.
          </p>
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold text-red-700">Withdraw consent</summary>
            <form action={withdrawConsent} className="mt-3 space-y-3">
              <input type="hidden" name="token" value={token} />
              <label className="flex gap-3">
                <input type="checkbox" name="confirm" required className="mt-1 size-5 shrink-0" />
                <span>I want to withdraw my consent. I understand {child} will no longer be able to use the site.</span>
              </label>
              <SubmitButton pendingText="Saving…" className="rounded-full border border-red-300 px-5 py-2 font-semibold text-red-700 hover:bg-red-50">
                Withdraw consent
              </SubmitButton>
            </form>
          </details>
        </section>
      ) : (
        <form action={giveConsent} className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <input type="hidden" name="token" value={token} />
          <label className="block">
            <span className="mb-1 block font-medium">Your full name / మీ పూర్తి పేరు</span>
            <input name="parent_name" required maxLength={100} defaultValue={student.parent_name ?? ""} className={field} />
          </label>
          <label className="block">
            <span className="mb-1 block font-medium">You are {child}&apos;s / మీరు విద్యార్థికి</span>
            <select name="relation" required defaultValue="" className={field}>
              <option value="" disabled>Choose…</option>
              {RELATIONS.map((r) => (
                <option key={r.value} value={r.value}>{r.en} / {r.te}</option>
              ))}
            </select>
          </label>
          <label className="flex gap-3">
            <input type="checkbox" name="adult" required className="mt-1 size-5 shrink-0" />
            <span>
              I am {child}&apos;s parent or legal guardian, and I am 18 years old or older.
              <span lang="te" className="block text-sm text-slate-600">నేను విద్యార్థి తల్లి/తండ్రి/సంరక్షకుడిని, నా వయస్సు 18 సంవత్సరాలు పైబడి ఉంది.</span>
            </span>
          </label>
          <label className="flex gap-3">
            <input type="checkbox" name="agree" required className="mt-1 size-5 shrink-0" />
            <span>
              I have read the above and I agree that {child} can use the site and that the school can keep and use this information
              as described.
              <span lang="te" className="block text-sm text-slate-600">పై వివరాలు చదివాను. నా బిడ్డ ఈ సైట్ ఉపయోగించడానికి అనుమతి ఇస్తున్నాను.</span>
            </span>
          </label>
          <SubmitButton
            pendingText="Saving… / సేవ్ అవుతోంది…"
            className="w-full rounded-full bg-accent px-6 py-3 font-semibold text-white shadow-sm hover:bg-accent-dark"
          >
            I give my consent / అనుమతి ఇస్తున్నాను
          </SubmitButton>
          <p className="text-xs text-slate-500">
            The school may call you on the mobile number given at sign-up to confirm. If you did not expect this message, you
            can ignore it.
          </p>
        </form>
      )}
    </Shell>
  );
}
