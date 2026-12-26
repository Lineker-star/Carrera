"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";
import { hasSessionHint } from "@/lib/session-hint";

/**
 * Inside the installed app the marketing home is skipped. Members open their dashboard; visitors open
 * Discover (jobs, courses, employers) instead of a login page. Sign-in only appears when they engage.
 */
export function StandaloneRedirect({ guests = true }: { guests?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!standalone) return;
    if (hasSessionHint()) router.replace("/dashboard");
    else if (guests) router.replace("/discover");
  }, [router, guests]);
  return null;
}
