import { redirect } from "next/navigation";

/** Study materials now live in the "Subjects & study materials" tab. */
export default function AdminMaterialsPage() {
  redirect("/admin/curriculum");
}
