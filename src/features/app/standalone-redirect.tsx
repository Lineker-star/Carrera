"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";

/** Inside the installed app the marketing home is skipped: open the app itself. */
export function StandaloneRedirect() {
  const router = useRouter();
  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) router.replace("/dashboard");
  }, [router]);
  return null;
}
