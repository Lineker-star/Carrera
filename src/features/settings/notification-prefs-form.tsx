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
    | "account";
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
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-sm">
          <caption className="sr-only">{t("title")}</caption>
          <thead className="bg-muted/50 text-left">
            <tr>
              <th scope="col" className="p-3 font-semibold">
                {t("category")}
              </th>
              {channels.map((c) => (
                <th
                  key={c}
                  scope="col"
                  className="p-3 text-center font-semibold"
                >
                  {t(`channels.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.category}>
                <th scope="row" className="p-3 text-left font-medium">
                  <span className="block">
                    {t(`categories.${r.category}.label`)}
                  </span>
                  <span className="block text-xs font-normal text-muted-foreground">
                    {t(`categories.${r.category}.hint`)}
                  </span>
                </th>
                {channels.map((c) => (
                  <td key={c} className="p-3 text-center">
                    <input
                      type="checkbox"
                      checked={r[c]}
                      onChange={() => toggle(r.category, c)}
                      aria-label={`${t(`categories.${r.category}.label`)} — ${t(`channels.${c}`)}`}
                      className="size-5 accent-[var(--color-brand)]"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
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
