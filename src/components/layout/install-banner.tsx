"use client";

import { Download, Share, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const KEY = "carreraa:install-dismissed";

/** Phones only: invites browser users to install the app (Android prompt, iOS Add to Home Screen hint). */
export function InstallBanner() {
  const t = useTranslations("app");
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone || localStorage.getItem(KEY)) return;
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallEvent);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    if (isIos) {
      // browser-only fact, read after hydration
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIos(true);
      setShow(true);
    }
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!show) return null;
  const dismiss = () => {
    localStorage.setItem(KEY, "1");
    setShow(false);
  };
  return (
    <aside
      aria-label={t("bannerTitle")}
      className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 rounded-2xl border p-3 shadow-soft glass lg:hidden"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
        {ios ? (
          <Share className="size-5" aria-hidden="true" />
        ) : (
          <Download className="size-5" aria-hidden="true" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{t("bannerTitle")}</p>
        <p className="text-xs text-muted-foreground">
          {ios ? t("bannerIos") : t("bannerBody")}
        </p>
      </div>
      {prompt ? (
        <Button
          type="button"
          size="sm"
          className="min-h-11"
          onClick={async () => {
            await prompt.prompt();
            await prompt.userChoice;
            dismiss();
          }}
        >
          {t("bannerCta")}
        </Button>
      ) : null}
      <button
        type="button"
        onClick={dismiss}
        aria-label={t("close")}
        className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-muted"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </aside>
  );
}
