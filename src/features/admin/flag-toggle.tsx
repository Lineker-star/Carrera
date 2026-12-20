"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import { setFeatureFlag } from "@/server/actions/admin";

function useErr() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}

export function FlagToggle({
  flagKey,
  enabled,
}: {
  flagKey: string;
  enabled: boolean;
}) {
  const t = useTranslations("admin.flags");
  const err = useErr();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant={enabled ? "default" : "outline"}
      role="switch"
      aria-checked={enabled}
      aria-label={flagKey}
      disabled={pending}
      className="min-h-11 min-w-20"
      onClick={() =>
        start(async () => {
          const res = await setFeatureFlag({ key: flagKey, enabled: !enabled });
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("saved"));
          router.refresh();
        })
      }
    >
      {enabled ? t("on") : t("off")}
    </Button>
  );
}

export function NewFlag() {
  const t = useTranslations("admin.flags");
  const err = useErr();
  const router = useRouter();
  const [key, setKey] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await setFeatureFlag({ key, enabled: false });
          if (!res.ok) return void toast.error(err(res.error.code));
          setKey("");
          toast.success(t("saved"));
          router.refresh();
        });
      }}
    >
      <div className="min-w-56 space-y-1">
        <Label htmlFor="nf-key">{t("newKey")}</Label>
        <Input
          id="nf-key"
          value={key}
          required
          pattern="[a-z][a-z0-9_]{2,59}"
          title={t("keyHint")}
          onChange={(e) => setKey(e.target.value)}
          className="min-h-11"
        />
      </div>
      <Button type="submit" disabled={pending} className="min-h-11">
        {t("create")}
      </Button>
    </form>
  );
}
