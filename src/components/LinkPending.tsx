"use client";

import { useLinkStatus } from "next/link";
import { Spinner } from "./PageLoading";

/**
 * Put inside a <Link> that stays on the same page (a tab or filter): shows a small turning circle
 * the moment it's pressed, until the new list arrives.
 */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? <Spinner className="ml-2 size-3.5 align-[-2px]" /> : null;
}
