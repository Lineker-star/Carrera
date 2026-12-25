"use client";

import { useEffect, useState } from "react";
import { usePathname } from "@/i18n/navigation";

/** Thin top progress bar while an in-app navigation loads, like a native app's page transition cue. */
export function RouteProgress() {
  const pathname = usePathname();
  const [active, setActive] = useState(false);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey)
        return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement)) return;
      if (a.target === "_blank" || a.origin !== location.origin) return;
      if (a.pathname === location.pathname && a.search === location.search)
        return;
      setActive(true);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    // the route changed: finish the bar (fail-safe timeout covers aborted navigations)
    const done = setTimeout(() => setActive(false), 150);
    return () => clearTimeout(done);
  }, [pathname]);

  useEffect(() => {
    if (!active) return;
    const failSafe = setTimeout(() => setActive(false), 8000);
    return () => clearTimeout(failSafe);
  }, [active]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden"
    >
      <div
        className={
          active
            ? "h-full w-full origin-left animate-[route-progress_1.6s_ease-out_forwards] bg-brand"
            : "h-full w-0"
        }
      />
    </div>
  );
}
