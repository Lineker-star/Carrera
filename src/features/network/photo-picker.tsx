"use client";

import { ImagePlus, Loader2, X } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ok, type ActionResult } from "@/lib/result";
import {
  MAX_POST_PHOTOS,
  postPhotoUrl,
  type PostPhoto,
} from "@/lib/post-media";
import { uploadPostPhoto } from "@/server/actions/network";
import { shrinkPhoto } from "./shrink-photo";

/** A photo in the composer: already stored (`path`) or waiting on this device (`blob`). */
export type DraftPhoto = {
  key: string;
  url: string;
  alt: string;
  width: number;
  height: number;
  path?: string;
  blob?: Blob;
};

export const toDraft = (p: PostPhoto): DraftPhoto => ({
  ...p,
  key: p.path,
  url: postPhotoUrl(p.path),
});

/** Sends photos that are not stored yet, one request each. Finished uploads are kept for a retry. */
export async function uploadDrafts(
  drafts: DraftPhoto[],
  onStored: (key: string, path: string) => void,
): Promise<ActionResult<PostPhoto[]>> {
  const out: PostPhoto[] = [];
  for (const d of drafts) {
    let path = d.path;
    if (!path) {
      const fd = new FormData();
      fd.set("photo", d.blob!);
      const res = await uploadPostPhoto(fd);
      if (!res.ok) return res;
      path = res.data;
      onStored(d.key, path);
    }
    out.push({ path, alt: d.alt.trim(), width: d.width, height: d.height });
  }
  return ok(out);
}

export function PhotoPicker({
  photos,
  onChange,
  disabled,
}: {
  photos: DraftPhoto[];
  onChange: (update: (prev: DraftPhoto[]) => DraftPhoto[]) => void;
  disabled: boolean;
}) {
  const t = useTranslations("network.photos");
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const urls = useRef<string[]>([]);
  useEffect(() => {
    const made = urls.current;
    return () => made.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const add = async (files: File[]) => {
    const room = MAX_POST_PHOTOS - photos.length;
    if (files.length > room) toast.info(t("limit", { max: MAX_POST_PHOTOS }));
    setBusy(true);
    for (const file of files.slice(0, room)) {
      const small = await shrinkPhoto(file);
      if (!small) {
        toast.error(t("unreadable", { name: file.name }));
        continue;
      }
      const url = URL.createObjectURL(small.blob);
      urls.current.push(url);
      onChange((prev) => [...prev, { ...small, key: url, url, alt: "" }]);
    }
    setBusy(false);
    if (input.current) input.current.value = "";
  };

  return (
    <div className="space-y-2">
      {photos.length > 0 ? (
        <ul className="space-y-2">
          {photos.map((p, i) => (
            <li key={p.key} className="flex gap-2 rounded-lg border p-2">
              <div className="relative size-20 shrink-0 overflow-hidden rounded-md bg-muted">
                <Image
                  src={p.url}
                  alt=""
                  fill
                  sizes="80px"
                  unoptimized={!!p.blob}
                  className="object-cover"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <label
                  htmlFor={`${id}-alt-${i}`}
                  className="text-xs font-medium"
                >
                  {t("alt", { n: i + 1 })}
                </label>
                <Input
                  id={`${id}-alt-${i}`}
                  className="min-h-11"
                  maxLength={300}
                  value={p.alt}
                  placeholder={t("altPlaceholder")}
                  onChange={(ev) => {
                    const alt = ev.target.value;
                    onChange((prev) =>
                      prev.map((x) => (x.key === p.key ? { ...x, alt } : x)),
                    );
                  }}
                />
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-11 shrink-0"
                disabled={disabled}
                aria-label={t("remove", { n: i + 1 })}
                onClick={() =>
                  onChange((prev) => prev.filter((x) => x.key !== p.key))
                }
              >
                <X aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept="image/jpeg,image/png,image/webp"
        onChange={(ev) => void add(Array.from(ev.target.files ?? []))}
      />
      <Button
        type="button"
        variant="ghost"
        className="min-h-11"
        disabled={disabled || busy || photos.length >= MAX_POST_PHOTOS}
        onClick={() => input.current?.click()}
      >
        {busy ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : (
          <ImagePlus aria-hidden="true" />
        )}
        {t("add", { count: photos.length, max: MAX_POST_PHOTOS })}
      </Button>
    </div>
  );
}
