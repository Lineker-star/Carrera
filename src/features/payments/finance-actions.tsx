"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRouter } from "@/i18n/navigation";
import {
  decidePayout,
  reconcileNow,
  setPaymentsLive,
} from "@/server/actions/payments";

function useErr() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}

export function ReconcileButton() {
  const t = useTranslations("payments.admin");
  const err = useErr();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await reconcileNow();
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(
            t("reconciled", {
              checked: res.data.checked,
              settled: res.data.settled,
            }),
          );
          router.refresh();
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
      {t("reconcile")}
    </Button>
  );
}

export function LiveToggle({
  live,
  canToggle,
}: {
  live: boolean;
  canToggle: boolean;
}) {
  const t = useTranslations("payments.admin");
  const err = useErr();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
      <p className="text-sm">
        <span className="font-semibold">{t("liveLabel")}</span>{" "}
        <span
          className={
            live
              ? "font-semibold text-success"
              : "font-semibold text-muted-foreground"
          }
        >
          {live ? t("liveOn") : t("liveOff")}
        </span>
      </p>
      {canToggle ? (
        <Button
          type="button"
          variant={live ? "outline" : "default"}
          className="min-h-11"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await setPaymentsLive(!live);
              if (!res.ok) return void toast.error(err(res.error.code));
              router.refresh();
            })
          }
        >
          {live ? t("switchOff") : t("switchOn")}
        </Button>
      ) : null}
    </div>
  );
}

export function PayoutActions({ id, status }: { id: string; status: string }) {
  const t = useTranslations("payments.admin");
  const err = useErr();
  const router = useRouter();
  const [note, setNote] = useState("");
  const [ref, setRef] = useState("");
  const [pending, start] = useTransition();
  const run = (action: "approve" | "reject" | "paid") =>
    start(async () => {
      const res = await decidePayout({
        payoutId: id,
        action,
        note: note || undefined,
        reference: ref || undefined,
      });
      if (!res.ok) return void toast.error(err(res.error.code));
      setNote("");
      setRef("");
      router.refresh();
    });
  if (status === "paid" || status === "rejected") return null;
  return (
    <div className="flex flex-wrap items-end gap-2">
      {status === "approved" ? (
        <Input
          aria-label={t("payoutRef")}
          placeholder={t("payoutRef")}
          value={ref}
          onChange={(e) => setRef(e.target.value)}
          className="min-h-11 w-44"
        />
      ) : null}
      <Input
        aria-label={t("note")}
        placeholder={t("note")}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="min-h-11 w-44"
      />
      {status === "requested" ? (
        <Button
          type="button"
          className="min-h-11"
          disabled={pending}
          onClick={() => run("approve")}
        >
          {t("approve")}
        </Button>
      ) : (
        <Button
          type="button"
          className="min-h-11"
          disabled={pending}
          onClick={() => run("paid")}
        >
          {t("markPaid")}
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        disabled={pending}
        onClick={() => run("reject")}
      >
        {t("reject")}
      </Button>
    </div>
  );
}
