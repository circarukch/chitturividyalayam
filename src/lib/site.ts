import { headers } from "next/headers";

/** The school's public address. Links in emails always point here, so parents and staff see the real domain. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.chitturividyalayam.com").replace(/\/+$/, "");

/**
 * Address to put in an email link. On a developer's own computer it is that computer's address,
 * so links can be tested; everywhere else it is the public address.
 */
export async function siteUrl() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return `http://${host}`;
  return SITE_URL;
}
