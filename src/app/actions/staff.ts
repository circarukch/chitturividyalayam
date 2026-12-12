"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { escapeHtml, isEmailConfigured, sendEmail } from "@/lib/email";
import { findLoginTarget } from "@/lib/login-email";
import { createServiceClient, isServiceConfigured } from "@/lib/supabase/admin";
import { getProfile } from "@/lib/supabase/server";
import { isStaffRole, ROLE_LABELS, type StaffRole } from "@/lib/staff";

export type AddStaffState = { error?: string; done?: string; sentAt?: number };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const back = (msg: string) => redirect(`/admin/staff?msg=${encodeURIComponent(msg)}`);

/**
 * An admin adds a Principal, Teacher or another Admin. The account is ready straight away
 * (no approval step), and the person logs in on the front page with an email code like everyone else.
 */
export async function addStaff(_prev: AddStaffState, fd: FormData): Promise<AddStaffState> {
  const me = await getProfile();
  if (me?.role !== "admin") return { error: "Only admins can add people." };
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ");
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const role = String(fd.get("role") ?? "");
  if (name.length < 2 || name.length > 100) return { error: "Please enter the person's full name." };
  if (!EMAIL.test(email)) return { error: "Please enter a valid email address." };
  if (!isStaffRole(role)) return { error: "Please choose a role." };
  if (!isServiceConfigured) return { error: "Adding people needs the Supabase secret key in Vercel." };

  // An email can belong to one account only (it is how that person logs in).
  if ((await findLoginTarget(email)).kind !== "none") {
    return { error: "This email already has an account on the site (for example as a student or a parent's email). Please use another email." };
  }

  const db = createServiceClient();
  const { data, error } = await db.auth.admin.createUser({ email, email_confirm: true });
  if (error || !data.user) {
    console.error("addStaff createUser failed", error);
    return {
      error: /already|registered|exists/i.test(error?.message ?? "")
        ? "This email already has an account on the site. Please use another email."
        : "We couldn't add this person. Please try again.",
    };
  }
  // A database rule makes every new account a waiting student; turn it into the chosen role.
  const now = new Date().toISOString();
  const { error: upErr } = await db
    .from("profiles")
    .update({ role, status: "approved", full_name: name, created_by: me.id, decided_at: now, decided_by: me.id })
    .eq("id", data.user.id);
  if (upErr) {
    console.error("addStaff profile update failed", upErr);
    // Don't leave a half-made account behind.
    await db.auth.admin.deleteUser(data.user.id);
    return { error: "We couldn't add this person. Has the staff-roles SQL been run in Supabase?" };
  }

  const emailed = isEmailConfigured && (await sendEmail({ to: email, ...welcomeEmail(name, role, await siteUrl()) }));
  revalidatePath("/admin/staff");
  return {
    done: `${name} was added as ${ROLE_LABELS[role]}.${emailed ? " We emailed them how to log in." : " Please tell them to log in on the website with this email."}`,
    sentAt: Date.now(),
  };
}

async function siteUrl() {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
}

function welcomeEmail(name: string, role: StaffRole, site: string) {
  const label = ROLE_LABELS[role];
  const text = `Dear ${name},

You have been added to Chitturi Vidyalayam as ${label}.

To log in, open ${site} , press Log in and type this email address. We will email you a 6-digit code each time you log in. There is no password.

Chitturi Vidyalayam`;
  const html = `<p>Dear ${escapeHtml(name)},</p>
<p>You have been added to Chitturi Vidyalayam as <strong>${label}</strong>.</p>
<p>To log in, open <a href="${escapeHtml(site)}">${escapeHtml(site)}</a>, press <strong>Log in</strong> and type this email address. We will email you a 6-digit code each time you log in. There is no password.</p>
<p>Chitturi Vidyalayam</p>`;
  return { subject: `You have been added as ${label}`, text, html };
}

/** Loads a staff member another admin may change (never yourself, never a student). */
async function staffTarget(fd: FormData) {
  const me = await getProfile();
  if (me?.role !== "admin") redirect("/");
  if (!isServiceConfigured) back("This needs the Supabase secret key in Vercel.");
  const id = String(fd.get("id") ?? "");
  if (id === me.id) back("You can't change your own role or access. Ask another admin.");
  const db = createServiceClient();
  const { data } = await db.from("profiles").select("id, role, full_name, email").eq("id", id).maybeSingle<{
    id: string;
    role: string;
    full_name: string | null;
    email: string;
  }>();
  if (!data || !isStaffRole(data.role)) back("That person wasn't found.");
  return { me, db, person: data! };
}

/** Give a staff member a different role (Teacher, Principal or Admin). */
export async function changeRole(fd: FormData) {
  const { db, person } = await staffTarget(fd);
  const role = String(fd.get("role") ?? "");
  if (!isStaffRole(role)) back("Please choose a role.");
  if (role !== person.role) {
    await db.from("profiles").update({ role }).eq("id", person.id);
  }
  revalidatePath("/admin/staff");
  back(`${person.full_name ?? person.email} is now ${ROLE_LABELS[role as StaffRole]}.`);
}

/** Switch a staff member's access off (they can't use the site) or back on. Their account is kept. */
export async function setStaffAccess(fd: FormData) {
  const { me, db, person } = await staffTarget(fd);
  const on = fd.get("access") === "on";
  await db
    .from("profiles")
    .update({ status: on ? "approved" : "rejected", decided_at: new Date().toISOString(), decided_by: me.id })
    .eq("id", person.id);
  revalidatePath("/admin/staff");
  back(`${person.full_name ?? person.email} ${on ? "can use the site again" : "can no longer use the site"}.`);
}

/** Change a staff member's name (an admin may change their own too). It is how the site greets them: "Hi Gagana". */
export async function renameStaff(fd: FormData) {
  const me = await getProfile();
  if (me?.role !== "admin") redirect("/");
  if (!isServiceConfigured) back("This needs the Supabase secret key in Vercel.");
  const id = String(fd.get("id") ?? "");
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 100) back("Please enter a name of 2 to 100 letters.");
  const db = createServiceClient();
  const { data } = await db.from("profiles").select("id, role").eq("id", id).maybeSingle<{ id: string; role: string }>();
  if (!data || !isStaffRole(data.role)) back("That person wasn't found.");
  await db.from("profiles").update({ full_name: name }).eq("id", id);
  revalidatePath("/", "layout");
  back(`Name saved: ${name}.`);
}
