"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import { requestPayout } from "@/server/actions/payments";
import { MIN_PAYOUT_MINOR } from "./schemas";

function useErr() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}

export function PayoutForm({ available }: { available: number }) {
  const t = useTranslations("payments.earnings");
  const err = useErr();
  const router = useRouter();
  const [amount, setAmount] = useState(String(Math.max(available, 0)));
  const [method, setMethod] = useState<"mtn_momo" | "orange_money">("mtn_momo");
  const [phone, setPhone] = useState("");
  const [pending, start] = useTransition();
  const disabled = available < MIN_PAYOUT_MINOR;
  return (
    <form
      className="space-y-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await requestPayout({
            amount: Number(amount),
            method,
            phone,
          });
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("requested"));
          router.refresh();
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="po-amount">{t("amount")}</Label>
          <Input
            id="po-amount"
            type="number"
            inputMode="numeric"
            min={MIN_PAYOUT_MINOR}
            max={available}
            step={1}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="min-h-11"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="po-method">{t("method")}</Label>
          <select
            id="po-method"
            value={method}
            onChange={(e) => setMethod(e.target.value as typeof method)}
            className="min-h-11 w-full rounded-lg border bg-background px-3 text-sm"
          >
            <option value="mtn_momo">MTN Mobile Money</option>
            <option value="orange_money">Orange Money</option>
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="po-phone">{t("phone")}</Label>
          <Input
            id="po-phone"
            type="tel"
            inputMode="tel"
            required
            placeholder="6 70 00 00 00"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="min-h-11"
          />
        </div>
      </div>
      <p className="text-sm text-muted-foreground">{t("minimum")}</p>
      <Button type="submit" className="min-h-11" disabled={pending || disabled}>
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {t("submit")}
      </Button>
    </form>
  );
}
