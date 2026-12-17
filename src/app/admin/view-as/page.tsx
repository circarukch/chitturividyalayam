import type { Metadata } from "next";
import { Notice, primaryBtn } from "@/components/admin-ui";
import { SubmitButton } from "@/components/SubmitButton";
import { startViewAs } from "@/app/actions/view-as";
import { createClient, requireProfile } from "@/lib/supabase/server";
import type { ViewRole } from "@/lib/view-as";

export const metadata: Metadata = { title: "View as" };

type Person = { id: string; email: string; role: ViewRole; student_name: string | null; full_name: string | null };

const CARDS: { role: ViewRole; title: string; text: string; anyone: string; pick: string }[] = [
  {
    role: "student",
    title: "Student dashboard",
    text: "Choose a grade, subjects and chapters, the AI tutors' lessons, and My profile.",
    anyone: "Any student",
    pick: "Or a particular approved student (shows their profile and parent consent)",
  },
  {
    role: "teacher",
    title: "Teacher dashboard",
    text: "For real teachers. Every admin tab, view only: nothing to add, change or delete.",
    anyone: "Any teacher",
    pick: "Or a particular teacher",
  },
  {
    role: "principal",
    title: "Principal dashboard",
    text: "For the principal. Every admin tab, view only: nothing to add, change or delete.",
    anyone: "Any principal",
    pick: "Or a particular principal",
  },
];

/** Admins open any role's dashboard to check it, without logging in as that person. */
export default async function ViewAsPage({ searchParams }: PageProps<"/admin/view-as">) {
  await requireProfile((p) => p.role === "admin");
  const { msg } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, email, role, student_name, full_name")
    .or("and(role.eq.student,status.eq.approved),role.in.(teacher,principal)")
    .limit(2000)
    .overrideTypes<Person[]>();
  const name = (p: Person) => p.student_name ?? p.full_name ?? p.email;
  const people = (data ?? []).sort((a, b) => name(a).localeCompare(name(b)));

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">View as</h1>
      <p className="mt-1 text-slate-600">
        Open another role&rsquo;s dashboard to check how it works, without logging in as them. A bar at the top shows you are in a
        preview, and forms that would change their account are switched off. Press Exit preview to come back here.
      </p>
      <Notice msg={msg} />

      <ul className="mt-6 grid gap-4 md:grid-cols-3">
        {CARDS.map((c) => {
          const list = people.filter((p) => p.role === c.role);
          return (
            <li key={c.role} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-semibold">{c.title}</h2>
              <p className="mt-1 text-sm text-slate-600">{c.text}</p>
              <form action={startViewAs} className="mt-auto flex flex-col gap-3 pt-4">
                <input type="hidden" name="role" value={c.role} />
                <label className="block text-sm">
                  <span className="mb-1 block text-slate-600">{c.pick}</span>
                  <select
                    name="id"
                    defaultValue=""
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">{c.anyone}</option>
                    {list.map((p) => (
                      <option key={p.id} value={p.id}>
                        {name(p)}
                        {name(p) !== p.email ? ` (${p.email})` : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <SubmitButton pendingText="Opening…" className={primaryBtn}>
                  Open {c.title.toLowerCase()}
                </SubmitButton>
              </form>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
