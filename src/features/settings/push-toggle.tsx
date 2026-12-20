"use client";

import { BellRing, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  removePushSubscription,
  savePushSubscription,
} from "@/server/actions/notifications";

function keyToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function toB64(buf: ArrayBuffer | null): string {
  if (!buf) return "";
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

type State = "unsupported" | "denied" | "off" | "on";

/** Subscribes this browser to web push (the service worker shows the notifications). */
export function PushToggle({ publicKey }: { publicKey: string }) {
  const t = useTranslations("settings.notifications");
  const [state, setState] = useState<State | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    void (async () => {
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      )
        return setState("unsupported");
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })();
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
      try {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") return setState("denied");
        const reg =
          (await navigator.serviceWorker.getRegistration()) ??
          (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
        await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyToBytes(publicKey),
        });
        const res = await savePushSubscription({
          endpoint: sub.endpoint,
          p256dh: toB64(sub.getKey("p256dh")),
          auth: toB64(sub.getKey("auth")),
          userAgent: navigator.userAgent.slice(0, 300),
        });
        if (!res.ok) {
          await sub.unsubscribe();
          return void toast.error(t("pushFailed"));
        }
        setState("on");
        toast.success(t("pushEnabled"));
      } catch {
        toast.error(t("pushFailed"));
      }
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
