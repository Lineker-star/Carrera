"use client";

import { useEffect } from "react";
import { installGlobalErrorReporting } from "@/lib/sentry-browser";

/** Registers the service worker in production builds only (dev hot reload and caches do not mix). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    installGlobalErrorReporting();
  }, []);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    const register = () =>
      void navigator.serviceWorker.register("/sw.js", { scope: "/" });
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);
  return null;
}

/** Asks the worker to drop cached pages that belong to the signed-in user. */
export async function clearUserCaches() {
  if (!("serviceWorker" in navigator)) return;
  const reg = await navigator.serviceWorker.getRegistration();
  reg?.active?.postMessage("clear-user-caches");
}
