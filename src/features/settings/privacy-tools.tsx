"use client";

import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import {
  setAnalyticsOptOut,
  setLiteMode,
  setMarketingConsent,
} from "@/server/actions/preferences";

export function LiteToggle({ enabled }: { enabled: boolean }) {
  const t = useTranslations("settings.data");
  const router = useRouter();
  const [on, setOn] = useState(enabled);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="max-w-md">
        <p className="font-medium">{t("liteTitle")}</p>
        <p className="text-sm text-muted-foreground">{t("liteBody")}</p>
      </div>
      <Button
        type="button"
        role="switch"
        aria-checked={on}
        variant={on ? "default" : "outline"}
        disabled={pending}
        className="min-h-11 min-w-20"
        onClick={() =>
          start(async () => {
            const next = !on;
            const res = await setLiteMode(next);
            if (!res.ok) return void toast.error(t("failed"));
            setOn(next);
            router.refresh();
          })
        }
      >
        {on ? t("on") : t("off")}
      </Button>
    </div>
  );
}

export function ExportButton() {
  const t = useTranslations("settings.data");
  const [busy, setBusy] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const res = await fetch("/api/account/export", { cache: "no-store" });
          if (res.status === 429) return void toast.error(t("exportLimit"));
          if (!res.ok) return void toast.error(t("failed"));
          const url = URL.createObjectURL(await res.blob());
          const a = document.createElement("a");
          a.href = url;
          a.download = `carrera-export-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
        } finally {
          setBusy(false);
        }
      }}
    >
      <Download aria-hidden="true" />
      {t("exportButton")}
    </Button>
  );
}

export function AnalyticsToggle({ optedOut }: { optedOut: boolean }) {
  const t = useTranslations("settings.data");
  const [out, setOut] = useState(optedOut);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="max-w-md">
        <p className="font-medium">{t("analyticsTitle")}</p>
        <p className="text-sm text-muted-foreground">{t("analyticsBody")}</p>
      </div>
      <Button
        type="button"
        role="switch"
        aria-checked={!out}
        variant={out ? "outline" : "default"}
        disabled={pending}
        className="min-h-11 min-w-20"
        onClick={() =>
          start(async () => {
            const res = await setAnalyticsOptOut(!out);
            if (!res.ok) return void toast.error(t("failed"));
            setOut(!out);
          })
        }
      >
        {out ? t("off") : t("on")}
      </Button>
    </div>
  );
}

export function MarketingToggle({ granted }: { granted: boolean }) {
  const t = useTranslations("consent");
  const td = useTranslations("settings.data");
  const [on, setOn] = useState(granted);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="max-w-md">
        <p className="font-medium">{t("marketingTitle")}</p>
        <p className="text-sm text-muted-foreground">{t("marketingBody")}</p>
      </div>
      <Button
        type="button"
        role="switch"
        aria-checked={on}
        variant={on ? "default" : "outline"}
        disabled={pending}
        className="min-h-11 min-w-20"
        onClick={() =>
          start(async () => {
            const res = await setMarketingConsent(!on);
            if (!res.ok) return void toast.error(td("failed"));
            setOn(!on);
          })
        }
      >
        {on ? td("on") : td("off")}
      </Button>
    </div>
  );
}
