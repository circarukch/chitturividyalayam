import { NextResponse, type NextRequest } from "next/server";
import { createClient, getProfile } from "@/lib/supabase/server";
import { isStaffViewer } from "@/lib/dashboard";

/** Opens a school ID card through a short-lived private link: for admins, the Principal and Teachers (view only), or the student who uploaded it. */
export async function GET(request: NextRequest, { params }: RouteContext<"/school-id/[userId]">) {
  const { userId } = await params;
  const me = await getProfile();
  if (!me || (me.role !== "admin" && !isStaffViewer(me) && me.id !== userId)) return NextResponse.redirect(new URL("/", request.url));

  const supabase = await createClient();
  const { data: student } = await supabase.from("profiles").select("school_id_path").eq("id", userId).maybeSingle();
  if (!student?.school_id_path) return new NextResponse("No ID card has been uploaded.", { status: 404 });

  const { data } = await supabase.storage.from("school-ids").createSignedUrl(student.school_id_path, 60 * 10);
  if (!data?.signedUrl) return new NextResponse("Couldn't open the ID card. Please try again.", { status: 502 });
  const response = NextResponse.redirect(data.signedUrl);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
