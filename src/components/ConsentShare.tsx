"use client";

import { useState } from "react";

/** Buttons a student uses to send the consent link to their parent. */
export function ConsentShare({ url, message, whatsapp }: { url: string; message: string; whatsapp: string }) {
  const [copied, setCopied] = useState(false);
  const text = encodeURIComponent(message);
  const btn = "flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold";
  return (
    <div className="mt-3 grid gap-2 sm:grid-cols-3">
      <a href={`https://wa.me/${whatsapp}?text=${text}`} target="_blank" rel="noopener" className={`${btn} bg-[#128C7E] text-white hover:bg-[#0e6f64]`}>
        WhatsApp
      </a>
      <a href={`sms:${whatsapp ? `+${whatsapp}` : ""}?&body=${text}`} className={`${btn} bg-white text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50`}>
        SMS
      </a>
      <button
        type="button"
        onClick={() => navigator.clipboard?.writeText(url).then(() => setCopied(true))}
        className={`${btn} bg-white text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50`}
      >
        {copied ? "✓ Copied" : "Copy link"}
      </button>
    </div>
  );
}
