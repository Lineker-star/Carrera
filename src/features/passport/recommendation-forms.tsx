"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import {
  deleteRecommendation,
  respondRecommendation,
  writeRecommendation,
} from "@/server/actions/passport";
import { RECOMMENDATION_RELATIONSHIPS } from "./schemas";

function useErrorToast() {
  const e = useTranslations("errors");
  return (code: string): void => {
    toast.error(e.has(code) ? e(code) : e("unknown"));
  };
}

/** Shown to a signed-in visitor on someone's public profile. */
export function RecommendForm({
  userId,
  name,
}: {
  userId: string;
  name: string;
}) {
  const t = useTranslations("passport.recommend");
  const fail = useErrorToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  if (!open)
    return (
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        onClick={() => setOpen(true)}
      >
        {t("write", { name })}
      </Button>
    );
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.currentTarget);
        start(async () => {
          const res = await writeRecommendation({
            userId,
            relationship: fd.get("relationship"),
            body: fd.get("body"),
          });
          if (!res.ok) return fail(res.error.code);
          toast.success(t("sent"));
          setOpen(false);
          router.refresh();
        });
      }}
    >
      <div className="space-y-1">
        <label htmlFor="rec-rel" className="text-sm font-medium">
          {t("relationship")}
        </label>
        <select
          id="rec-rel"
          name="relationship"
          defaultValue="colleague"
          className="h-11 w-full rounded-md border border-input bg-background px-3 text-base"
        >
          {RECOMMENDATION_RELATIONSHIPS.map((r) => (
            <option key={r} value={r}>
              {t(`relationships.${r}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label htmlFor="rec-body" className="text-sm font-medium">
          {t("body")}
        </label>
        <textarea
          id="rec-body"
          name="body"
          required
          minLength={30}
          maxLength={1200}
          rows={5}
          className="w-full rounded-md border border-input bg-background p-3 text-base"
          placeholder={t("placeholder")}
        />
        <p className="text-xs text-muted-foreground">{t("hint")}</p>
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="min-h-11">
          {t("send")}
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

/** Accept / hide / delete controls on the owner's passport. */
export function ReviewButtons({
  id,
  status,
  mine,
}: {
  id: string;
  status: "pending" | "visible" | "hidden";
  mine: "recipient" | "author";
}) {
  const t = useTranslations("passport.recommend");
  const fail = useErrorToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: { code: string } }>) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return fail(res.error?.code ?? "unknown");
      router.refresh();
    });
  return (
    <div className="flex flex-wrap gap-2">
      {mine === "recipient" && status !== "visible" ? (
        <Button
          type="button"
          size="sm"
          className="min-h-11"
          disabled={pending}
          onClick={() =>
            run(() => respondRecommendation({ id, visible: true }))
          }
        >
          {t("accept")}
        </Button>
      ) : null}
      {mine === "recipient" && status === "visible" ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() =>
            run(() => respondRecommendation({ id, visible: false }))
          }
        >
          {t("hide")}
        </Button>
      ) : null}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="min-h-11"
        disabled={pending}
        onClick={() => run(() => deleteRecommendation({ id }))}
      >
        {t("delete")}
      </Button>
    </div>
  );
}
