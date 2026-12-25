"use client";

import { Download, Share, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export type AppLinks = {
  playStore?: string;
  apk?: string;
  appStore?: string;
};

function detectStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * Download buttons for the landing page. Store links win when configured;
 * otherwise Android uses the browser's install prompt and iOS shows the
 * "Add to Home Screen" steps. Both install the same full-screen app.
 */
export function InstallApp({
  links,
  className,
}: {
  links: AppLinks;
  className?: string;
}) {
  const t = useTranslations("app");
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [standalone, setStandalone] = useState(false);
  const [help, setHelp] = useState<"android" | "ios" | null>(null);

  useEffect(() => {
    // browser-only fact: read after hydration so server and client markup match
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStandalone(detectStandalone());
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallEvent);
    };
    const onInstalled = () => setStandalone(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (standalone)
    return (
      <p className={cn("text-sm font-medium", className)} role="status">
        {t("installed")}
      </p>
    );

  const androidClick = async () => {
    if (prompt) {
      await prompt.prompt();
      await prompt.userChoice;
      setPrompt(null);
    } else setHelp("android");
  };

  const btn = cn(
    buttonVariants({ size: "lg" }),
    "h-11 gap-1.5 bg-white/15 px-2 text-[0.8125rem] whitespace-nowrap text-white [&_svg]:hidden sm:[&_svg]:block ring-1 ring-white/30 hover:bg-white/25 sm:h-12 sm:gap-2 sm:px-5 sm:text-base",
  );
  const androidHref = links.playStore ?? links.apk;
  const steps = (k: "androidSteps" | "iosSteps") => t.raw(k) as string[];

  return (
    <div className={className}>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-3">
        {androidHref ? (
          <a
            href={androidHref}
            className={btn}
            {...(links.apk && !links.playStore ? { download: true } : {})}
          >
            <Download aria-hidden="true" className="size-5" />
            {t("android")}
          </a>
        ) : (
          <Button type="button" className={btn} onClick={androidClick}>
            <Download aria-hidden="true" className="size-5" />
            {t("android")}
          </Button>
        )}
        {links.appStore ? (
          <a href={links.appStore} className={btn}>
            <Smartphone aria-hidden="true" className="size-5" />
            {t("ios")}
          </a>
        ) : (
          <Button type="button" className={btn} onClick={() => setHelp("ios")}>
            <Smartphone aria-hidden="true" className="size-5" />
            {t("ios")}
          </Button>
        )}
      </div>
      <Dialog open={help !== null} onOpenChange={(o) => !o && setHelp(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {help === "ios" ? t("howIos") : t("howAndroid")}
            </DialogTitle>
            <DialogDescription>
              {help === "ios" ? t("iosNote") : t("subtitle")}
            </DialogDescription>
          </DialogHeader>
          <ol className="list-decimal space-y-2 ps-5 text-sm">
            {(help === "ios" ? steps("iosSteps") : steps("androidSteps")).map(
              (s, i) => (
                <li key={i}>
                  {help === "ios" && i === 1 ? (
                    <Share
                      aria-hidden="true"
                      className="me-1 inline size-4 align-text-bottom"
                    />
                  ) : null}
                  {s}
                </li>
              ),
            )}
          </ol>
        </DialogContent>
      </Dialog>
    </div>
  );
}
