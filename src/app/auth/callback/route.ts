import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/server/supabase/server";

/** OAuth + magic-link landing: exchanges the PKCE `code` for a session. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNext(
    searchParams.get("next"),
    `/${routing.defaultLocale}/dashboard`,
  );

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }
  const locale = next.split("/")[1];
  const target = (routing.locales as readonly string[]).includes(locale)
    ? locale
    : routing.defaultLocale;
  return NextResponse.redirect(
    `${origin}/${target}/sign-in?error=link_invalid`,
  );
}
