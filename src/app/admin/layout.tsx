import { AdminNav } from "@/components/AdminNav";
import { TopBar } from "@/components/TopBar";
import { requireProfile } from "@/lib/supabase/server";

/**
 * The top bar and admin tabs stay on screen while moving between admin pages,
 * so only the page below them changes (with a loading placeholder straight away).
 */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const me = await requireProfile((p) => p.role === "admin");
  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar email={me.email} name={me.name} label="Admin" home="/admin" />
      <AdminNav />
      {children}
    </div>
  );
}
