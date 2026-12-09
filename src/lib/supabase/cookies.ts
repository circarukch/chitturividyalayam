import type { CookieOptions } from "@supabase/ssr";

/**
 * Login cookies last only until the browser is closed, so students enter a fresh
 * email code each time they come back. Deletions (maxAge 0) are kept as they are.
 */
export function sessionOnly(options: CookieOptions = {}): CookieOptions {
  if (options.maxAge === 0) return options;
  const rest = { ...options };
  delete rest.maxAge;
  delete rest.expires;
  return rest;
}
