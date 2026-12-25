import { createServerClient } from "@supabase/ssr";
import createIntlMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "@/i18n/routing";
import { buildCsp } from "@/lib/security-headers";
import { classifyPath, splitLocale } from "@/lib/route-guards";

const handleI18n = createIntlMiddleware(routing);

/**
 * 1. next-intl: locale detection / prefixing.
 * 2. Supabase: refresh the session cookies.
 * 3. Route guards: protected groups need a user; auth pages bounce signed-in users.
 * Authorization proper stays in RLS and server guards; this is a UX redirect.
 */
export default async function proxy(request: NextRequest) {
  // fresh nonce per request: scripts render with it and the CSP header allows only those
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp({
    nonce,
    isDev: process.env.NODE_ENV === "development",
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  });
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const response = await handle(new NextRequest(request, { headers }));
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

async function handle(request: NextRequest) {
  const response = handleI18n(request);
  // Locale redirect (e.g. "/" -> "/fr"): nothing else to do yet.
  if (response.headers.get("location")) return response;

  const { locale, path } = splitLocale(request.nextUrl.pathname);
  const kind = classifyPath(path);
  const hasSession = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-"));
  if (kind === "public" && !hasSession) return response;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(toSet) {
          for (const { name, value } of toSet) request.cookies.set(name, value);
          for (const { name, value, options } of toSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const redirectTo = (pathname: string, search = "") => {
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    url.search = search;
    const redirect = NextResponse.redirect(url);
    // Keep refreshed session cookies on the redirect response.
    for (const c of response.cookies.getAll()) redirect.cookies.set(c);
    return redirect;
  };

  if (kind === "protected" && !user) {
    const next = encodeURIComponent(path + request.nextUrl.search);
    return redirectTo(`/${locale}/sign-in`, `?next=${next}`);
  }
  if (kind === "auth" && user) {
    return redirectTo(`/${locale}/dashboard`);
  }
  return response;
}

export const config = {
  matcher: "/((?!api|auth|_next|_vercel|.*\\..*).*)",
};
