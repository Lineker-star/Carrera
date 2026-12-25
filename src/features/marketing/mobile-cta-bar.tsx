"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Phones only: a sticky "Get started / Sign in" bar that appears after the hero and hides near the footer. */
export function MobileCtaBar({
  start,
  signIn,
}: {
  start: string;
  signIn: string;
}) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const nearEnd =
        y + window.innerHeight > document.documentElement.scrollHeight - 420;
      setShow(y > 420 && !nearEnd);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div
      aria-hidden={!show}
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t bg-background/90 px-3 pe-20 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur-xl transition-transform duration-200 sm:hidden",
        show ? "translate-y-0" : "pointer-events-none translate-y-full",
      )}
    >
      <Link
        href="/sign-in"
        tabIndex={show ? 0 : -1}
        className={cn(
          buttonVariants({ size: "lg" }),
          "h-11 flex-1 gap-2 bg-highlight text-highlight-foreground hover:bg-highlight/90",
        )}
      >
        {start}
        <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
      </Link>
      <Link
        href="/sign-in"
        tabIndex={show ? 0 : -1}
        className={cn(buttonVariants({ variant: "outline" }), "h-11 px-4")}
      >
        {signIn}
      </Link>
    </div>
  );
}
