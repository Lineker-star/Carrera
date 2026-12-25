"use client";

import { BellRing, Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { enablePush, pushSupport } from "@/features/settings/push-client";

const KEY = "carreraa:push-prompt-dismissed";

/**
 * First-run card inviting installed-app users to turn on push notifications.
 * Shown only inside the installed app (or after the install banner was dismissed), once permission is undecided.
 */
export function PushPrompt({ publicKey }: { publicKey: string }) {
  const t = useTranslations("app");
  const [show, setShow] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (localStorage.getItem(KEY)) return;
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!standalone && !localStorage.getItem("carreraa:install-dismissed"))
      return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void pushSupport().then((s) => {
      if (s !== "off" || Notification.permission !== "default") return;
      timer = setTimeout(() => setShow(true), 6000);
    });
    return () => clearTimeout(timer);
  }, []);

  if (!show) return null;
  const close = () => {
    localStorage.setItem(KEY, "1");
    setShow(false);
  };
  return (
    <aside
      aria-label={t("pushTitle")}
      className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 rounded-2xl border p-3 shadow-soft glass md:hidden"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
        <BellRing className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{t("pushTitle")}</p>
        <p className="text-xs text-muted-foreground">{t("pushBody")}</p>
      </div>
      <Button
        type="button"
        size="sm"
        className="min-h-11"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await enablePush(publicKey);
            if (res === "failed") return void toast.error(t("pushFailed"));
            if (res === "on") toast.success(t("pushOn"));
            close();
          })
        }
      >
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {t("pushCta")}
      </Button>
      <button
        type="button"
        onClick={close}
        aria-label={t("close")}
        className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-muted"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </aside>
  );
}
