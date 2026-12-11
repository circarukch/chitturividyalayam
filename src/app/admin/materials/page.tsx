import { redirect } from "next/navigation";

/** Study materials now live in the "Subjects & Chapters" tab. */
export default function AdminMaterialsPage() {
  redirect("/admin/curriculum");
}
