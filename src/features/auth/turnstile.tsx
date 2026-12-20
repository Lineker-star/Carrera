"use client";

import Script from "next/script";
import { useEffect, useId, useRef } from "react";
import { publicEnv } from "@/lib/env";

type TurnstileApi = {
  render: (
    el: HTMLElement,
    opts: {
      sitekey: string;
      theme?: "auto" | "light" | "dark";
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
    },
  ) => string;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/** Cloudflare Turnstile widget. Remount with a new `key` to get a fresh token. */
export function Turnstile({
  onToken,
}: {
  onToken: (token: string | undefined) => void;
}) {
  const siteKey = publicEnv().NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const container = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const id = useId();

  useEffect(() => {
    if (!siteKey) return;
    let cancelled = false;
    const mount = () => {
      if (cancelled || !window.turnstile || !container.current) return;
      if (widgetId.current) return;
      widgetId.current = window.turnstile.render(container.current, {
        sitekey: siteKey,
        theme: "auto",
        callback: (t) => onToken(t),
        "expired-callback": () => onToken(undefined),
        "error-callback": () => onToken(undefined),
      });
    };
    if (window.turnstile) mount();
    else
      window.addEventListener("carrera:turnstile-ready", mount, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener("carrera:turnstile-ready", mount);
      if (widgetId.current && window.turnstile) {
        window.turnstile.remove(widgetId.current);
        widgetId.current = null;
      }
    };
  }, [siteKey, onToken]);

  if (!siteKey) return null;
  return (
    <>
      <Script
        id={`turnstile-${id}`}
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="lazyOnload"
        onReady={() => {
          window.dispatchEvent(new Event("carrera:turnstile-ready"));
        }}
      />
      <div ref={container} data-testid="turnstile" className="min-h-[65px]" />
    </>
  );
}

/** True when a captcha token must be collected before submitting. */
export function captchaRequired(): boolean {
  return Boolean(publicEnv().NEXT_PUBLIC_TURNSTILE_SITE_KEY);
}
