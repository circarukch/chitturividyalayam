import { logout } from "@/app/actions/auth";

export function LogoutButton({ className = "" }: { className?: string }) {
  return (
    <form action={logout}>
      <button className={`rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 ${className}`}>
        Log out
      </button>
    </form>
  );
}
