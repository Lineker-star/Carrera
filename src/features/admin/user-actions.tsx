"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import { setUserRole, setUserSuspended } from "@/server/actions/admin";

const ROLES = ["admin", "moderator", "support", "finance"] as const;

function useErr() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}

export function UserActions({
  userId,
  roles,
  suspended,
  canManage,
}: {
  userId: string;
  roles: string[];
  suspended: boolean;
  canManage: boolean;
}) {
  const t = useTranslations("admin.users");
  const err = useErr();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [reason, setReason] = useState("");
  if (!canManage) return null;
  return (
    <div className="space-y-3 border-t pt-3">
      <fieldset className="space-y-1">
        <legend className="text-xs font-semibold text-muted-foreground">
          {t("roles")}
        </legend>
        <div className="flex flex-wrap gap-2">
          {ROLES.map((r) => {
            const has = roles.includes(r);
            return (
              <Button
                key={r}
                type="button"
                size="sm"
                variant={has ? "default" : "outline"}
                aria-pressed={has}
                disabled={pending}
                className="min-h-11"
                onClick={() =>
                  start(async () => {
                    const res = await setUserRole({
                      userId,
                      role: r,
                      grant: !has,
                    });
                    if (!res.ok) return void toast.error(err(res.error.code));
                    toast.success(t("saved"));
                    router.refresh();
                  })
                }
              >
                {t(`role.${r}`)}
              </Button>
            );
          })}
        </div>
      </fieldset>
      {suspended ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await setUserSuspended({ userId, suspended: false });
              if (!res.ok) return void toast.error(err(res.error.code));
              toast.success(t("saved"));
              router.refresh();
            })
          }
        >
          {t("reinstate")}
        </Button>
      ) : (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            start(async () => {
              const res = await setUserSuspended({
                userId,
                suspended: true,
                reason,
              });
              if (!res.ok) return void toast.error(err(res.error.code));
              toast.success(t("saved"));
              setReason("");
              router.refresh();
            });
          }}
        >
          <div className="min-w-48 flex-1 space-y-1">
            <Label htmlFor={`sr-${userId}`}>{t("reason")}</Label>
            <Input
              id={`sr-${userId}`}
              value={reason}
              maxLength={300}
              required
              onChange={(e) => setReason(e.target.value)}
              className="min-h-11"
            />
          </div>
          <Button
            type="submit"
            variant="destructive"
            className="min-h-11"
            disabled={pending}
          >
            {t("suspend")}
          </Button>
        </form>
      )}
    </div>
  );
}
