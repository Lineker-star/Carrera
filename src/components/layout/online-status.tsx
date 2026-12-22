"use client";

import { WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";

/** Native-style connectivity feedback: a slim banner while offline and a toast on reconnect. */
export function OnlineStatus() {
  const t = useTranslations("shell");
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    // browser-only fact, read after hydration
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOffline(!navigator.onLine);
    const off = () => setOffline(true);
    const on = () => {
      setOffline(false);
      toast.success(t("backOnline"));
    };
    window.addEventListener("offline", off);
    window.addEventListener("online", on);
    return () => {
      window.removeEventListener("offline", off);
      window.removeEventListener("online", on);
    };
  }, [t]);

  if (!offline) return null;
  return (
    <div
      role="status"
      className="sticky top-14 z-20 flex items-center justify-center gap-2 bg-warning/20 px-4 py-2 text-center text-sm font-medium"
    >
      <WifiOff className="size-4 shrink-0" aria-hidden="true" />
      {t("offline")}
    </div>
  );
}
