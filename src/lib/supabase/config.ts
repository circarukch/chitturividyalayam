export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** False until the Supabase keys are added, so previews still work without logins. */
export const isAuthConfigured = Boolean(supabaseUrl && supabaseKey);
