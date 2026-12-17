"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getProfile } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const text = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Only our own pages, never another website. */
function safeBack(fd: FormData, fallback: string) {
  const back = text(fd, "back", 300);
  return back.startsWith("/") && !back.startsWith("//") ? back : fallback;
}

function done(path: string, message?: string): never {
  revalidatePath("/", "layout");
  const clean = path.replace(/([?&])msg=[^&]*&?/, "$1").replace(/[?&]$/, "");
  redirect(message ? `${clean}${clean.includes("?") ? "&" : "?"}msg=${encodeURIComponent(message)}` : clean);
}

/** A student picks their current grade (once; after that the school changes it). The database checks the same. */
export async function setMyGrade(fd: FormData) {
  const me = await getProfile();
  if (me?.role !== "student") redirect("/");
  const back = safeBack(fd, "/home");
  const grade = text(fd, "grade_id", 36);
  if (!UUID.test(grade)) done(back, "Please choose your grade.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_my_grade", { p_grade: grade });
  if (error) {
    console.error("set_my_grade failed", error.message);
    done(back, /changed by the school/.test(error.message)
      ? "Your grade is already saved. Please ask the school to change it."
      : "Couldn't save your grade. Please try again.");
  }
  done(back);
}

/** A student asks to study another grade. An admin decides on the Grade requests tab. */
export async function requestGrade(fd: FormData) {
  const me = await getProfile();
  if (me?.role !== "student" || me.status !== "approved") redirect("/");
  const back = safeBack(fd, "/home");
  const grade = text(fd, "grade_id", 36);
  if (!UUID.test(grade)) done(back, "Please choose the grade you'd like to study.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_grade", { p_grade: grade, p_reason: text(fd, "reason", 300) || null });
  if (error) {
    console.error("request_grade failed", error.message);
    done(back, "Couldn't send your request. Please try again.");
  }
  const messages: Record<string, string> = {
    sent: "Request sent. The school will decide, and the grade appears here once they agree.",
    pending: "You have already asked for this grade. The school will decide soon.",
    approved: "You already have this grade.",
    current: "This is already your current grade.",
  };
  done(back, messages[String(data)] ?? messages.sent);
}

const DECISIONS = ["approve", "decline", "current", "reopen"] as const;
type Decision = (typeof DECISIONS)[number];

/**
 * Admins decide on a request: give access, decline, give access and make it the student's current grade,
 * or put a decided request back to waiting. Database rules allow this for admins only.
 */
export async function decideGradeRequest(fd: FormData) {
  const me = await getProfile();
  if (me?.role !== "admin") redirect("/");
  const back = safeBack(fd, "/admin/grade-requests");
  const id = text(fd, "id", 36);
  const decision = text(fd, "decision", 10) as Decision;
  if (!UUID.test(id) || !DECISIONS.includes(decision)) done(back);
  const supabase = await createClient();
  const { data: req } = await supabase
    .from("grade_requests")
    .select("student_id, grade_id")
    .eq("id", id)
    .maybeSingle<{ student_id: string; grade_id: string }>();
  if (!req) done(back, "Couldn't find this request. It may have been removed.");

  const status = decision === "decline" ? "declined" : decision === "reopen" ? "pending" : "approved";
  const { error } = await supabase
    .from("grade_requests")
    .update(status === "pending" ? { status, decided_at: null, decided_by: null } : { status, decided_at: new Date().toISOString(), decided_by: me.id })
    .eq("id", id);
  let failed = Boolean(error);
  if (!error && decision === "current") {
    const { error: e } = await supabase.from("profiles").update({ current_grade_id: req.grade_id }).eq("id", req.student_id).eq("role", "student");
    failed = Boolean(e);
    if (e) console.error("make current grade failed", e.message);
  }
  if (error) console.error("decideGradeRequest failed", error.message);
  done(
    back,
    failed
      ? "Couldn't save the decision. Please try again."
      : {
          approve: "Access given. The student can open this grade now.",
          current: "Done. This is now the student's current grade.",
          decline: "Declined. The student sees that the school said no, and can ask again later.",
          reopen: "Moved back to Waiting.",
        }[decision],
  );
}
