import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { isAuthConfigured, supabaseKey, supabaseUrl } from "@/lib/supabase/config";
import { sessionOnly } from "@/lib/supabase/cookies";
import { TERMS_HEADER, USER_HEADER } from "@/lib/supabase/user-header";

/**
 * Keeps the login session fresh and checks it once per request. Pages read the checked user id
 * from a request header, so they don't ask Supabase "who is this?" a second time.
 * Each page still decides who may see it.
 */
export async function proxy(request: NextRequest) {
  if (!isAuthConfigured) return NextResponse.next({ request: { headers: withUser(request.headers) } });

  let toSet: { name: string; value: string; options: CookieOptions }[] = [];
  let extraHeaders: Record<string, string> = {};
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        toSet = cookiesToSet;
        extraHeaders = headers ?? {};
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  const terms = (data?.claims?.user_metadata as { terms_version?: unknown } | undefined)?.terms_version;

  const response = NextResponse.next({
    request: {
      headers: withUser(request.headers, typeof userId === "string" ? userId : undefined, typeof terms === "string" ? terms : ""),
    },
  });
  for (const { name, value, options } of toSet) response.cookies.set(name, value, sessionOnly(options));
  for (const [key, value] of Object.entries(extraHeaders)) response.headers.set(key, value);
  return response;
}

/** The request headers the page sees. A user id sent by the browser itself is always dropped. */
function withUser(headers: Headers, userId?: string, terms = "") {
  const out = new Headers(headers);
  out.delete(USER_HEADER);
  out.delete(TERMS_HEADER);
  if (userId) {
    out.set(USER_HEADER, userId);
    out.set(TERMS_HEADER, terms);
  }
  return out;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
