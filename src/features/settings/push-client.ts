import { savePushSubscription } from "@/server/actions/notifications";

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

export type PushSupport = "unsupported" | "denied" | "off" | "on";

export async function pushSupport(): Promise<PushSupport> {
  if (
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  )
    return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? "on" : "off";
}

/** Asks permission, subscribes this device and stores it. Used by the settings switch and the first-run prompt. */
export async function enablePush(
  publicKey: string,
): Promise<"on" | "denied" | "failed"> {
  try {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return "denied";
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
      return "failed";
    }
    return "on";
  } catch {
    return "failed";
  }
}
