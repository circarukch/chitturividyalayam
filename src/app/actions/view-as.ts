"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/supabase/server";
import { encodeViewAs, VIEW_AS_COOKIE, VIEW_HOME, VIEW_ROLES, type ViewRole } from "@/lib/view-as";

/** An admin opens another role's dashboard to check it. Nothing about anyone's account changes. */
export async function startViewAs(fd: FormData) {
  const me = await getProfile();
  if (me?.role !== "admin") redirect("/");
  const role = String(fd.get("role") ?? "") as ViewRole;
  if (!VIEW_ROLES.includes(role)) redirect("/admin/view-as");
  const id = String(fd.get("id") ?? "");
  (await cookies()).set(VIEW_AS_COOKIE, encodeViewAs(role, id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  redirect(VIEW_HOME[role]);
}

export async function stopViewAs() {
  (await cookies()).delete(VIEW_AS_COOKIE);
  redirect("/admin/view-as");
}
