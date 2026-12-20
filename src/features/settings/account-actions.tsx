"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useRouter } from "@/i18n/navigation";
import { clearUserCaches } from "@/components/layout/sw-register";
import { signOut } from "@/server/actions/auth";
import {
  requestAccountDeletion,
  restoreAccount,
} from "@/server/actions/profile";

export function SignOutButton() {
  const t = useTranslations("settings");
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await clearUserCaches();
          await signOut();
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
      {t("signOut")}
    </Button>
  );
}

export function DeleteAccount() {
  const t = useTranslations("settings.delete");
  const e = useTranslations("errors");
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="destructive">
          {t("button")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("confirmTitle")}</DialogTitle>
          <DialogDescription>{t("confirmBody")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
          >
            {t("cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await requestAccountDeletion();
                if (res && !res.ok) {
                  toast.error(e(res.error.code as Parameters<typeof e>[0]));
                }
              })
            }
          >
            {pending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : null}
            {t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RestoreAccount() {
  const t = useTranslations("settings.delete");
  const e = useTranslations("errors");
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await restoreAccount();
          if (!res.ok)
            toast.error(e(res.error.code as Parameters<typeof e>[0]));
          else router.refresh();
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
      {t("restore")}
    </Button>
  );
}
