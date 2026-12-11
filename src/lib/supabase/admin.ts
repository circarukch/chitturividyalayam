import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./config";

const secretKey = process.env.SUPABASE_SECRET_KEY ?? "";
export const isServiceConfigured = Boolean(supabaseUrl && secretKey);

/**
 * Server-only client that skips row security. Use it only after checking who is asking,
 * for writes students may not make themselves (saved lessons, recorded speech).
 */
export function createServiceClient() {
  return createClient(supabaseUrl, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
