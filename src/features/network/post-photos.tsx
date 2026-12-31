"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { postPhotoUrl, type PostPhoto } from "@/lib/post-media";
import { cn } from "@/lib/utils";

/** Photos of a post: one wide picture or a two-column grid; tapping one opens it large. */
export function PostPhotos({
  photos,
  author,
}: {
  photos: PostPhoto[];
  author: string;
}) {
  const t = useTranslations("network.photos");
  const [open, setOpen] = useState<number | null>(null);
  if (photos.length === 0) return null;
  const alt = (p: PostPhoto, i: number) =>
    p.alt || t("fallbackAlt", { name: author, n: i + 1 });
  const single = photos.length === 1;
  const current = open === null ? null : photos[open];
  const step = (by: number) =>
    setOpen((o) => ((o ?? 0) + by + photos.length) % photos.length);
  return (
    <>
      <ul className={cn("grid gap-1", !single && "grid-cols-2")}>
        {photos.map((p, i) => (
          <li
            key={p.path}
            className={cn(photos.length === 3 && i === 0 && "col-span-2")}
          >
            <button
              type="button"
              onClick={() => setOpen(i)}
              className={cn(
                "relative block w-full overflow-hidden rounded-lg bg-muted focus-visible:ring-3 focus-visible:ring-ring",
                single || (photos.length === 3 && i === 0)
                  ? "aspect-video"
                  : "aspect-square",
              )}
            >
              <Image
                src={postPhotoUrl(p.path)}
                alt={alt(p, i)}
                fill
                sizes={
                  single
                    ? "(min-width: 1024px) 480px, 100vw"
                    : "(min-width: 1024px) 240px, 50vw"
                }
                className="object-cover"
              />
            </button>
          </li>
        ))}
      </ul>
      <Dialog
        open={current !== null}
        onOpenChange={(o) => (o ? null : setOpen(null))}
      >
        {current && open !== null ? (
          <DialogContent className="max-h-[92dvh] overflow-y-auto pt-12 sm:max-w-3xl">
            <DialogTitle className="sr-only">
              {t("viewer", { n: open + 1, total: photos.length })}
            </DialogTitle>
            <Image
              key={current.path}
              src={postPhotoUrl(current.path)}
              alt={alt(current, open)}
              width={current.width}
              height={current.height}
              sizes="(min-width: 768px) 768px, 100vw"
              className="mx-auto max-h-[70dvh] w-auto rounded-lg object-contain"
            />
            <DialogDescription className={current.alt ? "" : "sr-only"}>
              {alt(current, open)}
            </DialogDescription>
            {photos.length > 1 ? (
              <div className="flex items-center justify-between">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-11"
                  aria-label={t("previous")}
                  onClick={() => step(-1)}
                >
                  <ChevronLeft aria-hidden="true" className="rtl:rotate-180" />
                </Button>
                <span aria-live="polite" className="text-muted-foreground">
                  {open + 1} / {photos.length}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-11"
                  aria-label={t("next")}
                  onClick={() => step(1)}
                >
                  <ChevronRight aria-hidden="true" className="rtl:rotate-180" />
                </Button>
              </div>
            ) : null}
          </DialogContent>
        ) : null}
      </Dialog>
    </>
  );
}
