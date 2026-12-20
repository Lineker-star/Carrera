import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";

// Phase 2 adds Supabase session refresh and route guards here.
export default createMiddleware(routing);

export const config = {
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
