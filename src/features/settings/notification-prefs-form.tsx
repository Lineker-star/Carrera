"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { saveNotificationPreferences } from "@/server/actions/notifications";

export type PrefRow = {
  category:
    | "applications"
    | "interviews"
    | "alerts"
    | "jobs"
    | "payments"
    | "messages"
    | "account"
    | "courses";
  in_app: boolean;
  email: boolean;
  push: boolean;
  sms: boolean;
  whatsapp: boolean;
};

const CHANNELS = ["in_app", "email", "push", "sms", "whatsapp"] as const;

export function NotificationPrefsForm({
  initial,
  pushAvailable,
  smsAvailable,
  whatsappAvailable,
}: {
  initial: PrefRow[];
  pushAvailable: boolean;
  smsAvailable: boolean;
  whatsappAvailable: boolean;
}) {
  const t = useTranslations("settings.notifications");
  const e = useTranslations("errors");
  const [rows, setRows] = useState(initial);
  const [pending, start] = useTransition();
  const channels = CHANNELS.filter(
    (c) =>
      (c !== "push" || pushAvailable) &&
      (c !== "sms" || smsAvailable) &&
      (c !== "whatsapp" || whatsappAvailable),
  );
  const toggle = (cat: string, ch: (typeof CHANNELS)[number]) =>
    setRows((rs) =>
      rs.map((r) => (r.category === cat ? { ...r, [ch]: !r[ch] } : r)),
    );
  return (
    <form
      className="space-y-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await saveNotificationPreferences({ prefs: rows });
          if (!res.ok)
            return void toast.error(
              e.has(res.error.code as never)
                ? e(res.error.code as never)
                : e("unknown"),
            );
          toast.success(t("saved"));
        });
      }}
    >
      <div className="space-y-3">
        {rows.map((r) => (
          <fieldset key={r.category} className="rounded-xl border bg-card p-4">
            <legend className="px-1 text-sm font-semibold">
              {t(`categories.${r.category}.label`)}
            </legend>
            <p className="text-xs text-muted-foreground">
              {t(`categories.${r.category}.hint`)}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {channels.map((c) => (
                <label
                  key={c}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5"
                >
                  <input
                    type="checkbox"
                    checked={r[c]}
                    onChange={() => toggle(r.category, c)}
                    aria-label={`${t(`categories.${r.category}.label`)} — ${t(`channels.${c}`)}`}
                    className="size-5 accent-[var(--color-brand)]"
                  />
                  <span aria-hidden="true">{t(`channels.${c}`)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <Button type="submit" className="min-h-11" disabled={pending}>
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {t("save")}
      </Button>
    </form>
  );
}
