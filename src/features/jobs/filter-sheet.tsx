"use client";

import { Loader2, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useRouter } from "@/i18n/navigation";

/** Phones and tablets: job filters in a bottom sheet, with the button to apply them always in reach. */
export function JobFilterSheet({
  count,
  resetHref,
  children,
}: {
  count: number;
  resetHref: string;
  children: ReactNode;
}) {
  const t = useTranslations("jobs.filters");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const go = (href: string) => {
    setOpen(false);
    start(() => router.push(href));
  };
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 shrink-0 snap-start rounded-full lg:hidden"
        >
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <SlidersHorizontal aria-hidden="true" />
          )}
          {t("open", { count })}
        </Button>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="mx-auto max-h-[88dvh] w-full gap-0 rounded-t-3xl sm:max-w-xl"
      >
        <div className="flex items-center justify-between gap-2 border-b py-2 ps-4 pe-2">
          <SheetTitle>{t("title")}</SheetTitle>
          <SheetClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11"
              aria-label={t("close")}
            >
              <X aria-hidden="true" />
            </Button>
          </SheetClose>
        </div>
        <SheetDescription className="sr-only">{t("hint")}</SheetDescription>
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(ev) => {
            ev.preventDefault();
            const u = new URLSearchParams();
            for (const [k, v] of new FormData(ev.currentTarget))
              if (typeof v === "string" && v.trim()) u.append(k, v.trim());
            const qs = u.toString();
            go(qs ? `/jobs?${qs}` : "/jobs");
          }}
        >
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
            {children}
          </div>
          <div className="flex gap-2 border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            <Button
              type="button"
              variant="outline"
              className="min-h-12 flex-1"
              onClick={() => go(resetHref)}
            >
              {t("reset")}
            </Button>
            <Button type="submit" className="min-h-12 flex-2">
              {t("show")}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
