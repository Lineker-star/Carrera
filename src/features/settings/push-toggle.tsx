"use client";

import { BellRing, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { removePushSubscription } from "@/server/actions/notifications";
import { enablePush, pushSupport } from "./push-client";

type State = "unsupported" | "denied" | "off" | "on";

/** Subscribes this browser to web push (the service worker shows the notifications). */
export function PushToggle({ publicKey }: { publicKey: string }) {
  const t = useTranslations("settings.notifications");
  const [state, setState] = useState<State | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    void pushSupport().then(setState);
  }, []);

  if (state === null) return null;
  if (state === "unsupported" || state === "denied")
    return (
      <p className="rounded-xl border bg-muted/40 p-3 text-sm text-muted-foreground">
        {state === "denied" ? t("pushDenied") : t("pushUnsupported")}
      </p>
    );

  const enable = () =>
    start(async () => {
      const res = await enablePush(publicKey);
      if (res === "denied") return setState("denied");
      if (res === "failed") return void toast.error(t("pushFailed"));
      setState("on");
      toast.success(t("pushEnabled"));
    });

  const disable = () =>
    start(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
    });

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
      <p className="text-sm">
        {state === "on" ? t("pushOnBody") : t("pushOffBody")}
      </p>
      <Button
        type="button"
        variant={state === "on" ? "outline" : "default"}
        className="min-h-11"
        disabled={pending}
        onClick={state === "on" ? disable : enable}
      >
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : (
          <BellRing aria-hidden="true" />
        )}
        {state === "on" ? t("pushDisable") : t("pushEnable")}
      </Button>
    </div>
  );
}
