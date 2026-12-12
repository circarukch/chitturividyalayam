import type { Metadata } from "next";
import { ThemeToggle } from "@/components/ThemeToggle";
import Image from "next/image";
import Link from "next/link";
import logo from "../../../public/logo.png";
import { TERMS_VERSION } from "@/lib/terms";

export const metadata: Metadata = { title: "Terms and Conditions" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-bold text-brand-dark">{title}</h2>
      <div className="mt-2 space-y-2 text-slate-700">{children}</div>
    </section>
  );
}

/** Public page: the terms every new user agrees to during sign-up. */
export default function TermsPage() {
  const updated = new Date(TERMS_VERSION).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  return (
    <div className="min-h-dvh">
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="flex items-center justify-between gap-3">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full reload lands on the right home page */}
          <a href="/" className="flex items-center gap-3 font-bold text-brand-dark">
            <Image src={logo} alt="" width={40} height={40} className="size-10" />
            Chitturi Vidyalayam
          </a>
          <ThemeToggle />
        </div>
        <h1 className="mt-6 text-2xl font-bold sm:text-3xl">Terms and Conditions</h1>
        <p className="mt-1 text-sm text-slate-500">Last updated {updated}</p>

        <Section title="About these terms">
          <p>
            These terms apply to everyone who uses chitturividyalayam.com: students, their parents or guardians, and school
            staff. By ticking the box when you sign up, you agree to them. If you are under 18, please read them with a parent
            or guardian.
          </p>
        </Section>

        <Section title="Your account">
          <ul className="list-disc space-y-1 pl-5">
            <li>Sign up with your own email address and give true details about the student, parent and school.</li>
            <li>Keep your email account safe. Anyone who can read your email can log in, because we send a code there each time.</li>
            <li>Each account is for one student. Do not share it or use someone else&apos;s.</li>
            <li>A school admin checks every sign-up. We may decline, pause or close an account if details are wrong or these terms are not followed.</li>
          </ul>
        </Section>

        <Section title="Parent or guardian consent">
          <p>
            Students under 18 can use the site only after a parent or guardian gives consent. A parent or guardian can withdraw
            consent at any time, and the student then cannot use the site until consent is given again.
          </p>
        </Section>

        <Section title="Using the site well">
          <ul className="list-disc space-y-1 pl-5">
            <li>Use the site for learning. Be respectful in anything you type or say to the tutors.</li>
            <li>Do not try to break, overload or get around the site&apos;s safety and access controls.</li>
            <li>Do not share personal details such as phone numbers or home addresses in questions to the tutors.</li>
          </ul>
        </Section>

        <Section title="AI tutors">
          <p>
            Our tutors are AI computer programs, not real people. They can make mistakes, so check important answers with a
            teacher. Read more on our{" "}
            <Link href="/safety" className="font-semibold text-brand underline">
              Student safety and AI tutors
            </Link>{" "}
            page.
          </p>
        </Section>

        <Section title="Study materials">
          <p>
            Lessons and study materials on the site are for your own learning. Please do not copy, sell or share them outside
            the site without the school&apos;s permission.
          </p>
        </Section>

        <Section title="Your information">
          <p>
            We collect only what we need to run the site: the student&apos;s and parent&apos;s names, contact details, school name,
            school ID card and how the student uses the lessons. We use it to approve accounts, teach and keep students safe,
            and we do not sell it. A parent or guardian can ask us to correct or delete the student&apos;s information by
            contacting the school.
          </p>
        </Section>

        <Section title="Changes to these terms">
          <p>
            We may update these terms. When we do, we change the date at the top of this page, and may ask you to agree again.
          </p>
        </Section>

        <Section title="Contact">
          <p>For any question about these terms, please contact Chitturi Vidyalayam.</p>
        </Section>
      </main>
    </div>
  );
}
