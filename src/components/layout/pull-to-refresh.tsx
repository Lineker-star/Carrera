"use client";

import { ArrowDown, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";

const THRESHOLD = 72;

/** Native-style pull to refresh on touch screens: re-fetches the current page's server data. */
export function PullToRefresh() {
  const t = useTranslations("shell");
  const router = useRouter();
  const [pull, setPull] = useState(0);
  const [pending, start] = useTransition();
  const startY = useRef<number | null>(null);
  const distance = useRef(0);

  useEffect(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) return;
    const reset = () => {
      startY.current = null;
      distance.current = 0;
      setPull(0);
    };
    const onStart = (e: TouchEvent) => {
      startY.current = window.scrollY <= 0 ? e.touches[0]!.clientY : null;
    };
    const onMove = (e: TouchEvent) => {
      if (startY.current === null) return;
      const dy = e.touches[0]!.clientY - startY.current;
      if (dy <= 0 || window.scrollY > 0) return reset();
      distance.current = Math.min(dy * 0.5, THRESHOLD * 1.4);
      setPull(distance.current);
    };
    const onEnd = () => {
      if (startY.current !== null && distance.current >= THRESHOLD) {
        navigator.vibrate?.(8);
        start(() => router.refresh());
      }
      reset();
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("touchcancel", reset, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", reset);
    };
  }, [router]);

  if (pull === 0 && !pending) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+3.5rem)] z-30 flex justify-center md:hidden"
      style={{ transform: `translateY(${pending ? 16 : pull / 2}px)` }}
    >
      <span className="grid size-10 place-items-center rounded-full border bg-card shadow-lg">
        {pending ? (
          <Loader2 className="size-5 animate-spin" aria-hidden="true" />
        ) : (
          <ArrowDown
            aria-hidden="true"
            className="size-5 transition-transform"
            style={{
              transform: pull >= THRESHOLD ? "rotate(180deg)" : undefined,
            }}
          />
        )}
        <span className="sr-only">{t("refreshing")}</span>
      </span>
    </div>
  );
}
