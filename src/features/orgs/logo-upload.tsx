"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import { removeOrgLogo, uploadOrgLogo } from "@/server/actions/orgs";

export function OrgLogoUpload({
  orgId,
  hasLogo,
}: {
  orgId: string;
  hasLogo: boolean;
}) {
  const t = useTranslations("org.logo");
  const e = useTranslations("errors");
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const finish = (
    r: { ok: true } | { ok: false; error: { code: string } },
    message: string,
  ) => {
    if (input.current) input.current.value = "";
    if (!r.ok)
      return void toast.error(
        e.has(r.error.code as never) ? e(r.error.code as never) : e("unknown"),
      );
    toast.success(message);
    router.refresh();
  };
  return (
    <div className="min-w-0 flex-1 space-y-1.5">
      <Label htmlFor="org-logo">{t("label")}</Label>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          ref={input}
          id="org-logo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={pending}
          aria-describedby="org-logo-h"
          className="min-h-11 max-w-sm"
          onChange={(ev) => {
            const file = ev.target.files?.[0];
            if (!file) return;
            const fd = new FormData();
            fd.set("logo", file);
            start(async () =>
              finish(await uploadOrgLogo(orgId, fd), t("saved")),
            );
          }}
        />
        {pending ? (
          <Loader2 className="size-5 animate-spin" aria-hidden="true" />
        ) : null}
        {hasLogo ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={pending}
            onClick={() =>
              start(async () =>
                finish(await removeOrgLogo(orgId), t("removed")),
              )
            }
          >
            {t("remove")}
          </Button>
        ) : null}
      </div>
      <p id="org-logo-h" className="text-xs text-muted-foreground">
        {t("hint")}
      </p>
    </div>
  );
}
