"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRouter } from "@/i18n/navigation";
import { removeContent } from "@/server/actions/moderation";
import type { LiveType } from "./live-types";

/** Two-step takedown: the owner always receives the reason typed here. */
export function RemoveContent({
  type,
  id,
  label,
}: {
  type: LiveType;
  id: string;
  label: string;
}) {
  const t = useTranslations("admin.live");
  const e = useTranslations("errors");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  if (!open)
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11"
        aria-label={t("removeItem", { label })}
        onClick={() => setOpen(true)}
      >
        <Trash2 aria-hidden="true" />
        {t("remove")}
      </Button>
    );
  return (
    <form
      className="flex w-full flex-col gap-2 sm:flex-row"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const r = await removeContent({ type, id, reason });
          if (!r.ok)
            return void toast.error(
              e.has(r.error.code as never)
                ? e(r.error.code as never)
                : e("unknown"),
            );
          toast.success(t("removed"));
          router.refresh();
        });
      }}
    >
      <Input
        autoFocus
        aria-label={t("reason")}
        placeholder={t("reason")}
        value={reason}
        onChange={(ev) => setReason(ev.target.value)}
        maxLength={1000}
        required
        minLength={2}
        className="min-h-11 flex-1"
      />
      <div className="flex gap-2">
        <Button
          type="submit"
          variant="destructive"
          className="min-h-11"
          disabled={pending || reason.trim().length < 2}
        >
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {t("confirm")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="min-h-11"
          onClick={() => setOpen(false)}
        >
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
