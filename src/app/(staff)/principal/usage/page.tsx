import { redirect } from "next/navigation";

/** Usage & costs is for admins only, so an old link here goes to the dashboard's first tab. */
export default function Page() {
  redirect("/principal");
}
