"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Spinner } from "./PageLoading";

/**
 * A form's send button that answers the moment it's pressed: it shows a turning circle and
 * `pendingText` (for example "Saving…"), and can't be pressed twice while the server works.
 * With `confirm`, the first press only changes the button to that question (for deletes),
 * and a second press within a few seconds sends the form.
 */
export function SubmitButton({
  children,
  pendingText,
  confirm,
  className = "",
  name,
  value,
  disabled = false,
}: {
  children: React.ReactNode;
  pendingText?: string;
  confirm?: string;
  className?: string;
  name?: string;
  value?: string;
  /** Can't be pressed (for example while nothing is chosen yet). */
  disabled?: boolean;
}) {
  const { pending, data } = useFormStatus();
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const t = setTimeout(() => setAsking(false), 5000);
    return () => clearTimeout(t);
  }, [asking]);
  // With several buttons in one form, only the pressed one says it's working.
  const mine = pending && (!name || data?.get(name) === value);
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending || disabled}
      aria-busy={mine || undefined}
      onClick={(e) => {
        if (confirm && !asking) {
          e.preventDefault();
          setAsking(true);
        }
      }}
      className={`inline-flex items-center justify-center gap-2 ${pending ? "disabled:cursor-wait" : "disabled:cursor-not-allowed"} disabled:opacity-70 ${className} ${
        asking && !pending ? "ring-2 ring-red-400" : ""
      }`}
    >
      {mine && <Spinner />}
      {mine && pendingText ? pendingText : asking && confirm ? confirm : children}
    </button>
  );
}
