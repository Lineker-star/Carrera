"use client";

import { Sparkles } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

// The chat panel is only downloaded when someone opens it, so it costs nothing on first load.
const GuidePanel = dynamic(() => import("./guide-panel"), { ssr: false });

export function GuideLauncher() {
  const t = useTranslations("guide");
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      {open ? (
        <GuidePanel
          onClose={() => {
            setOpen(false);
            button.current?.focus();
          }}
        />
      ) : null}
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="fixed end-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 flex size-12 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-lg outline-offset-2 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-ring motion-reduce:transition-none sm:h-auto sm:min-h-12 sm:w-auto sm:px-4 lg:bottom-[calc(1rem+env(safe-area-inset-bottom))]"
      >
        <Sparkles className="size-5" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">{t("launcher")}</span>
      </button>
    </>
  );
}
