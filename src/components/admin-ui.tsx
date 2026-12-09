export const input =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30";
export const primaryBtn = "rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark";
export const dangerBtn = "rounded-full border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50";
export const ghostBtn =
  "cursor-pointer list-none rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 [&::-webkit-details-marker]:hidden";

export function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

export function Notice({ msg }: { msg?: string | string[] }) {
  if (typeof msg !== "string" || !msg) return null;
  return (
    <p role="status" className="mt-4 rounded-xl bg-brand-light p-3 text-sm text-brand-dark">
      {msg}
    </p>
  );
}
