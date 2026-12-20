"use client";

import { CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState, useTransition } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { cancelOrder, checkOrder } from "@/server/actions/payments";
import {
  authorizeRealtime,
  createBrowserSupabase,
} from "@/server/supabase/browser";

const POLL_MS = 3000;
const POLL_LIMIT_MS = 2 * 60_000;

/** Live order state: polls the provider every 3 s for 2 minutes and listens to Realtime updates. */
export function OrderStatus({
  orderId,
  initialStatus,
  channel,
  phone,
  nextHref,
  retryHref,
}: {
  orderId: string;
  initialStatus: string;
  channel: string | null;
  phone: string | null;
  nextHref: string | null;
  retryHref: string | null;
}) {
  const t = useTranslations("payments.order");
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [timedOut, setTimedOut] = useState(false);
  const [pending, start] = useTransition();

  const apply = useCallback(
    (next: string) => {
      setStatus(next);
      if (next !== "pending") router.refresh();
    },
    [router],
  );

  useEffect(() => {
    if (status !== "pending") return;
    let stop = false;
    const began = Date.now();
    const tick = async () => {
      const res = await checkOrder(orderId);
      if (!stop && res.ok) apply(res.data.status);
    };
    const id = window.setInterval(() => {
      if (Date.now() - began > POLL_LIMIT_MS) {
        window.clearInterval(id);
        setTimedOut(true);
        return;
      }
      void tick();
    }, POLL_MS);
    void tick();
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, [orderId, status, apply]);

  useEffect(() => {
    const supabase = createBrowserSupabase();
    const channelName = `order:${orderId}`;
    let cancelled = false;
    let sub: ReturnType<typeof supabase.channel> | undefined;
    void authorizeRealtime(supabase).then(() => {
      if (cancelled) return;
      sub = supabase
        .channel(channelName)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "orders",
            filter: `id=eq.${orderId}`,
          },
          (payload) =>
            apply(
              String((payload.new as { status?: string }).status ?? "pending"),
            ),
        )
        .subscribe();
    });
    return () => {
      cancelled = true;
      if (sub) void supabase.removeChannel(sub);
    };
  }, [orderId, apply]);

  if (status === "succeeded")
    return (
      <div role="status" className="space-y-4 rounded-2xl border bg-card p-6">
        <CheckCircle2 className="size-10 text-success" aria-hidden="true" />
        <h2 className="text-xl font-bold">{t("successTitle")}</h2>
        <p className="text-muted-foreground">{t("successBody")}</p>
        <div className="flex flex-wrap gap-2">
          {nextHref ? (
            <Link
              href={nextHref}
              className={cn(buttonVariants({ size: "lg" }), "min-h-12")}
            >
              {t("continue")}
            </Link>
          ) : null}
          <a
            href={`/api/receipts/${orderId}`}
            target="_blank"
            rel="noopener"
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "min-h-12",
            )}
          >
            {t("downloadReceipt")}
          </a>
        </div>
      </div>
    );

  if (status === "failed" || status === "cancelled")
    return (
      <div role="alert" className="space-y-4 rounded-2xl border bg-card p-6">
        <XCircle className="size-10 text-destructive" aria-hidden="true" />
        <h2 className="text-xl font-bold">
          {status === "cancelled" ? t("cancelledTitle") : t("failedTitle")}
        </h2>
        <p className="text-muted-foreground">{t("failedBody")}</p>
        {retryHref ? (
          <Link
            href={retryHref}
            className={cn(buttonVariants({ size: "lg" }), "min-h-12")}
          >
            {t("tryAgain")}
          </Link>
        ) : null}
      </div>
    );

  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-4 rounded-2xl border bg-card p-6"
    >
      {timedOut ? (
        <Clock className="size-10 text-muted-foreground" aria-hidden="true" />
      ) : (
        <Loader2
          className="size-10 animate-spin text-brand"
          aria-hidden="true"
        />
      )}
      <h2 className="text-xl font-bold">
        {timedOut ? t("slowTitle") : t("pendingTitle")}
      </h2>
      <p className="text-muted-foreground">
        {timedOut
          ? t("slowBody")
          : channel === "card"
            ? t("pendingCard")
            : t("pendingMomo", { phone: phone ?? "" })}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await checkOrder(orderId);
              if (res.ok) apply(res.data.status);
            })
          }
        >
          {t("checkNow")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="min-h-11"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await cancelOrder(orderId);
              if (res.ok) apply(res.data.status);
            })
          }
        >
          {t("cancel")}
        </Button>
      </div>
    </div>
  );
}
