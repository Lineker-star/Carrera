"use client";

import { PenLine } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { PostComposer } from "./post-parts";

/**
 * Phones: a "What's on your mind?" pill at the top of the feed and a floating write button open the
 * composer in a bottom sheet, so posting is one tap from anywhere in the feed.
 */
export function ComposeLauncher({
  groups,
  initial,
}: {
  groups: { id: string; name: string }[];
  initial: string;
}) {
  const t = useTranslations("network.feed");
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-14 w-full items-center gap-3 rounded-2xl border bg-card px-3 text-start shadow-soft active:bg-muted"
      >
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-brand/15 text-sm font-bold text-brand-text"
        >
          {initial}
        </span>
        <span className="flex-1 truncate text-sm text-muted-foreground">
          {t("composerPill")}
        </span>
        <PenLine className="size-5 text-muted-foreground" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => {
          navigator.vibrate?.(8);
          setOpen(true);
        }}
        aria-label={t("composerLabel")}
        className="fixed end-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 grid size-14 place-items-center rounded-full bg-highlight text-highlight-foreground shadow-lg active:scale-95"
      >
        <PenLine className="size-6" aria-hidden="true" />
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[90dvh] w-full gap-3 overflow-y-auto rounded-t-3xl px-4 pt-12 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:max-w-xl"
        >
          <SheetTitle className="sr-only">{t("composerLabel")}</SheetTitle>
          <SheetDescription className="sr-only">
            {t("composerPlaceholder")}
          </SheetDescription>
          <PostComposer groups={groups} onDone={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
