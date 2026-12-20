"use client";

import { CreditCard, Loader2, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import { cameroonOperator, normalizePhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { startCheckout } from "@/server/actions/payments";
import type { Channel } from "./schemas";

export function CheckoutForm({
  productId,
  orgId,
  jobId,
  channels,
  amountLabel,
}: {
  productId: string;
  orgId?: string;
  jobId?: string;
  channels: Channel[];
  amountLabel: string;
}) {
  const t = useTranslations("payments.checkout");
  const e = useTranslations("errors");
  const router = useRouter();
  const [channel, setChannel] = useState<Channel>(channels[0] ?? "mtn_momo");
  const [phone, setPhone] = useState("");
  const [touched, setTouched] = useState(false);
  const [pending, start] = useTransition();
  // One key per page visit: a double click or a retry after a network error reuses the same order.
  const key = useMemo(() => crypto.randomUUID(), []);

  const normalized = normalizePhone(phone);
  const operator = normalized ? cameroonOperator(normalized) : null;
  const phoneError =
    channel === "card" || !touched
      ? null
      : !normalized || !operator
        ? t("phoneInvalid")
        : operator !== channel
          ? t("phoneMismatch", { operator: t(`channels.${channel}`) })
          : null;

  const options: { id: Channel; icon: typeof Smartphone }[] = [
    { id: "mtn_momo" as const, icon: Smartphone },
    { id: "orange_money" as const, icon: Smartphone },
    { id: "card" as const, icon: CreditCard },
  ].filter((o) => channels.includes(o.id));

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setTouched(true);
    if (channel !== "card" && (!normalized || operator !== channel)) return;
    start(async () => {
      const res = await startCheckout({
        productId,
        channel,
        phone: channel === "card" ? undefined : phone,
        orgId,
        jobId,
        idempotencyKey: key,
      });
      if (!res.ok)
        return void toast.error(
          e.has(res.error.code as never)
            ? e(res.error.code as never)
            : e("unknown"),
        );
      if (res.data.redirectUrl) {
        window.location.assign(res.data.redirectUrl);
        return;
      }
      router.push(`/orders/${res.data.orderId}`);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">{t("method")}</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {options.map(({ id, icon: Icon }) => (
            <label
              key={id}
              className={cn(
                "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border bg-card p-3 text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                channel === id && "border-brand ring-1 ring-brand",
              )}
            >
              <input
                type="radio"
                name="channel"
                value={id}
                checked={channel === id}
                onChange={() => setChannel(id)}
                className="sr-only"
              />
              <Icon className="size-5" aria-hidden="true" />
              {t(`channels.${id}`)}
            </label>
          ))}
        </div>
      </fieldset>

      {channel !== "card" ? (
        <div className="space-y-2">
          <Label htmlFor="pay-phone">{t("phone")}</Label>
          <Input
            id="pay-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="6 70 00 00 00"
            value={phone}
            onChange={(ev) => setPhone(ev.target.value)}
            onBlur={() => setTouched(true)}
            aria-invalid={phoneError ? true : undefined}
            aria-describedby="pay-phone-help"
            className="min-h-11"
          />
          <p
            id="pay-phone-help"
            className={cn(
              "text-sm",
              phoneError ? "text-destructive" : "text-muted-foreground",
            )}
            role={phoneError ? "alert" : undefined}
          >
            {phoneError ?? t("phoneHelp")}
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t("cardHelp")}</p>
      )}

      <Button
        type="submit"
        size="lg"
        className="min-h-12 w-full"
        disabled={pending}
      >
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {pending ? t("starting") : t("pay", { amount: amountLabel })}
      </Button>
      <p className="text-center text-xs text-muted-foreground">{t("secure")}</p>
    </form>
  );
}
