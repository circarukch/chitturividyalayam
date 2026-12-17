import { NextResponse, type NextRequest } from "next/server";
import { canLearn } from "@/lib/access";
import { isStaffViewer } from "@/lib/dashboard";
import { createClient, getProfile } from "@/lib/supabase/server";

/** Opens a material through a short-lived private link, after checking who is asking. */
export async function GET(request: NextRequest, { params }: RouteContext<"/materials/[id]">) {
  const { id } = await params;
  const home = new URL("/", request.url);
  const me = await getProfile();
  // The Principal and Teachers may open files too (view only).
  if (!me || !(canLearn(me) || isStaffViewer(me))) return NextResponse.redirect(home);

  const supabase = await createClient();
  const { data: material } = await supabase.from("materials").select("file_path, file_name").eq("id", id).maybeSingle();
  if (!material) return new NextResponse("This material isn't available any more.", { status: 404 });

  const { data } = await supabase.storage.from("materials").createSignedUrl(material.file_path, 60 * 10);
  if (!data?.signedUrl) return new NextResponse("Couldn't open this file. Please try again.", { status: 502 });
  return NextResponse.redirect(data.signedUrl);
}
