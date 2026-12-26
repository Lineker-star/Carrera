"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * App bar that slides away while scrolling down and returns on the first upward flick (phones and tablets),
 * like a native app: more room for content, one gesture to get back to the controls.
 */
export function AutoHideHeader({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = Math.max(window.scrollY, 0);
      const dy = y - last.current;
      if (mq.matches || y < 72) setHidden(false);
      else if (dy > 8) setHidden(true);
      else if (dy < -8) setHidden(false);
      if (Math.abs(dy) > 8 || y < 72) last.current = y;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <header
      data-hidden={hidden}
      className={cn(
        "transition-transform duration-200 ease-out data-[hidden=true]:-translate-y-full motion-reduce:transition-none lg:data-[hidden=true]:translate-y-0",
        className,
      )}
    >
      {children}
    </header>
  );
}
