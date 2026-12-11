import type { Metadata } from "next";
import Link from "next/link";
import { chooseTutor } from "@/app/actions/tutors";
import { Notice } from "@/components/admin-ui";
import { PlayButton } from "@/components/PlayButton";
import { TopBar } from "@/components/TopBar";
import { canLearn } from "@/lib/access";
import { requireProfile } from "@/lib/supabase/server";
import { myTutor, setup } from "@/lib/tutor-server";
import { tutorIntro } from "@/lib/tutors";

export const metadata: Metadata = { title: "Choose your tutor" };

export default async function TutorsPage({ searchParams }: PageProps<"/tutors">) {
  const me = await requireProfile(canLearn);
  const { msg, back: backParam } = await searchParams;
  const back = typeof backParam === "string" && backParam.startsWith("/") && !backParam.startsWith("//") ? backParam : "/home";
  const { tutor: current, chosen, tutors } = await myTutor(me);
  const voice = setup.voice && setup.storage;

  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar email={me.email} label={me.role === "admin" ? "Admin" : undefined} />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Link href={back} className="text-sm text-brand hover:underline">
          ← Back
        </Link>
        <h1 className="mt-3 text-2xl font-bold sm:text-3xl">Choose your AI tutor</h1>
        <p lang="te" className="mt-1 text-slate-600">మీకు నచ్చిన AI ట్యూటర్‌ను ఎంచుకోండి</p>
        <p lang="hi" className="text-slate-600">अपनी पसंद का AI ट्यूटर चुनिए</p>
        <p className="mt-2 text-slate-600">
          Your tutor explains every chapter to you{voice ? " out loud" : ""}, in English, Telugu or Hindi, and answers your questions.
          You can change your tutor any time.
        </p>
        <Notice msg={msg} />
        <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-slate-700">
          <p className="font-semibold">🤖 Our tutors are AI, not real people</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            <li>They are computer programs that explain lessons. They can make mistakes, so check with your teacher.</li>
            <li>Never share personal details such as your address, phone number, photos or passwords.</li>
            <li>If anything upsets you or you feel unsafe, talk to a parent or teacher, or call Childline 1098.</li>
          </ul>
          <Link href="/safety" className="mt-2 inline-block font-semibold text-brand underline">
            How we keep students safe
          </Link>
        </div>

        {!tutors.length && <p className="mt-6 text-slate-600">Tutors will appear here soon.</p>}
        <ul className="mt-6 grid gap-5 sm:grid-cols-2">
          {tutors.map((t) => {
            const mine = chosen && current?.id === t.id;
            return (
              <li
                key={t.id}
                className={`flex flex-col rounded-3xl border bg-white p-6 shadow-sm ${mine ? "border-brand ring-2 ring-brand/30" : "border-slate-200"}`}
              >
                <div className="flex items-center gap-4">
                  <span aria-hidden className="grid size-20 shrink-0 place-items-center rounded-full bg-brand-light text-5xl">
                    {t.avatar}
                  </span>
                  <div>
                    <p className="text-xl font-bold">{t.name}</p>
                    <p className="text-slate-600">
                      <span lang="te">{t.name_te}</span> {t.name_hi && <span lang="hi">· {t.name_hi}</span>}
                    </p>
                    <p className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">🤖 AI tutor</p>
                    {mine && <p className="mt-1 text-sm font-semibold text-brand">✓ Your tutor</p>}
                  </div>
                </div>
                <p className="mt-4 text-slate-700">{tutorIntro(t, "en")}</p>
                <p lang="te" className="mt-2 text-slate-600">{tutorIntro(t, "te")}</p>
                <p lang="hi" className="mt-2 text-slate-600">{tutorIntro(t, "hi")}</p>
                <div className="mt-auto flex flex-wrap gap-2 pt-5">
                  {voice && (
                    <>
                      <PlayButton src={`/api/tutor/audio?kind=intro&tutor=${t.id}&lang=en`} label="Hear in English" />
                      <PlayButton src={`/api/tutor/audio?kind=intro&tutor=${t.id}&lang=te`} label="తెలుగులో వినండి" />
                      <PlayButton src={`/api/tutor/audio?kind=intro&tutor=${t.id}&lang=hi`} label="हिन्दी में सुनिए" />
                    </>
                  )}
                  {!mine && (
                    <form action={chooseTutor} className="ml-auto">
                      <input type="hidden" name="tutor_id" value={t.id} />
                      <input type="hidden" name="back" value={back} />
                      <button className="rounded-full bg-accent px-5 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
                        Choose {t.name}
                      </button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}
