import type { Metadata } from "next";
import { ThemeToggle } from "@/components/ThemeToggle";
import Image from "next/image";
import logo from "../../../public/logo.png";

export const metadata: Metadata = { title: "Student safety and AI tutors" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-bold text-brand-dark">{title}</h2>
      <div className="mt-2 space-y-2 text-slate-700">{children}</div>
    </section>
  );
}

/** Public page: how the site keeps children safe, as Anthropic's guidelines for services used by minors ask. */
export default function SafetyPage() {
  return (
    <div className="min-h-dvh bg-slate-50">
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="flex items-center justify-between gap-3">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full reload lands on the right home page */}
          <a href="/" className="flex items-center gap-3 font-bold text-brand-dark">
            <Image src={logo} alt="" width={40} height={40} className="size-10" />
            Chitturi Vidyalayam
          </a>
          <ThemeToggle />
        </div>
        <h1 className="mt-6 text-2xl font-bold sm:text-3xl">Student safety and AI tutors</h1>
        <p lang="te" className="mt-1 text-slate-600">విద్యార్థుల భద్రత మరియు AI ట్యూటర్లు</p>

        <Section title="Who can use the site">
          <p>
            The site is for school students. Each student signs up with a parent&apos;s name, email address and mobile number and a
            photo of their school ID card. We email the parent or guardian a private link to give their consent (or they can tell
            the school directly), and they can withdraw it at any time from the same link. A member of school staff checks every
            sign-up, and the student can use the site only after both.
          </p>
        </Section>

        <Section title="Our tutors are AI, not people">
          <p>
            Our tutors (for example Kavitha and Tarun) are AI: computer programs that explain lessons and answer questions about
            them. They are labelled as AI wherever students meet them. The lessons are written by Claude, an AI model made by
            Anthropic, and the voices come from Sarvam AI. AI can make mistakes, so students should check with their teachers.
          </p>
        </Section>

        <Section title="How we keep students safe">
          <ul className="list-disc space-y-1 pl-5">
            <li>Tutors only teach school subjects, follow rules written for children, and keep every answer age-appropriate.</li>
            <li>Every question a student types or speaks is checked before the tutor answers.</li>
            <li>Questions that are unsafe or inappropriate get a polite refusal, not an answer.</li>
            <li>
              If a student seems upset, unsafe or hurt, the tutor gently tells them to talk to a trusted adult and gives free
              helpline numbers, and school staff can see the message so they can help.
            </li>
            <li>School staff can read the questions students ask and the lessons the tutors write.</li>
            <li>Tutors never ask for personal details, and remind students not to share them.</li>
            <li>Each student can ask a limited number of questions a day.</li>
            <li>
              Every lesson is written once for each chapter and saved, so all students get the same lesson, and school staff can
              listen to it and have it rewritten.
            </li>
          </ul>
        </Section>

        <Section title="Your information">
          <p>
            We keep the details given at sign-up, and the questions students ask with the tutor&apos;s answers. Only school staff can
            see them. We do not sell them or use them for advertising. To write answers and voices, a question and the chapter&apos;s
            study material are sent to Anthropic and Sarvam AI. When a student uses the Speak button to ask a question out loud, their web browser
            turns speech into text using its own speech service (for example Google in Chrome, or Apple in Safari).
          </p>
        </Section>

        <Section title="Our commitment">
          <p>
            Chitturi Vidyalayam follows Anthropic&apos;s Usage Policy and its Guidelines for Organizations Serving Minors, and works to
            comply with the child-safety and data-protection laws that apply to us, including India&apos;s Digital Personal Data
            Protection Act, 2023.
          </p>
        </Section>

        <Section title="Need help now?">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Childline 1098</strong>: free, any time, for children who need help.</li>
            <li><strong>Tele-MANAS 14416</strong>: free mental health support, any time, in many Indian languages including Telugu, Hindi and English.</li>
            <li><strong>112</strong>: emergency.</li>
          </ul>
          <p>Parents and students with questions or worries about the site can talk to the school office.</p>
        </Section>
      </main>
    </div>
  );
}
