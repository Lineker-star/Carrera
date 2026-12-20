"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { reportError } from "@/lib/sentry-browser";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/** Last-resort boundary for a route: report, then let the user retry or leave. */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("errorPage");
  useEffect(() => {
    reportError(error);
  }, [error]);
  return (
    <div
      role="alert"
      className="mx-auto max-w-md space-y-4 px-4 py-20 text-center"
    >
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <p className="text-muted-foreground">{t("body")}</p>
      {error.digest ? (
        <p className="text-xs text-muted-foreground">
          {t("reference", { id: error.digest })}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" className="min-h-11" onClick={reset}>
          {t("retry")}
        </Button>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-lg border px-4 text-sm font-medium"
        >
          {t("home")}
        </Link>
      </div>
    </div>
  );
}
