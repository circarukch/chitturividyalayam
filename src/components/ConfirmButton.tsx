"use client";

import { useState } from "react";

/** A submit button that needs a second tap, for actions that can't be undone. */
export function ConfirmButton({ label, confirmLabel }: { label: string; confirmLabel: string }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type={armed ? "submit" : "button"}
      onClick={() => !armed && setArmed(true)}
      onBlur={() => setArmed(false)}
      className={`rounded-full border px-3 py-1 text-sm ${
        armed ? "border-red-600 bg-red-600 text-white" : "border-red-200 text-red-700 hover:bg-red-50"
      }`}
    >
      {armed ? confirmLabel : label}
    </button>
  );
}
