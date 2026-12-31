"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { sendSupportRequest } from "@/server/actions/support";
import { SUPPORT_TOPICS, type SupportTopic } from "./schemas";

export function ContactForm({
  defaults,
}: {
  defaults: { name: string; email: string };
}) {
  const t = useTranslations("help.form");
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  if (sent)
    return (
      <div
        role="status"
        className="flex items-start gap-3 rounded-2xl border border-brand bg-brand/10 p-5"
      >
        <CheckCircle2
          className="mt-0.5 size-5 shrink-0 text-brand-text"
          aria-hidden="true"
        />
        <div>
          <p className="font-semibold">{t("sentTitle")}</p>
          <p className="text-sm text-muted-foreground">{t("sentBody")}</p>
        </div>
      </div>
    );
  return (
    <form
      className="space-y-4 rounded-2xl border bg-card p-5"
      onSubmit={(ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.currentTarget);
        setError(null);
        start(async () => {
          const r = await sendSupportRequest({
            name: fd.get("name"),
            email: fd.get("email"),
            topic: fd.get("topic") as SupportTopic,
            message: fd.get("message"),
            website: fd.get("website"),
            locale: locale === "en" ? "en" : "fr",
          });
          if (!r.ok) {
            const known = ["invalid_email", "invalid_input", "rate_limited"];
            setError(known.includes(r.error.code) ? r.error.code : "unknown");
            return;
          }
          setSent(true);
          router.refresh();
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="s-name">{t("name")}</Label>
          <Input
            id="s-name"
            name="name"
            autoComplete="name"
            defaultValue={defaults.name}
            required
            minLength={2}
            maxLength={120}
            className="min-h-11"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-email">{t("email")}</Label>
          <Input
            id="s-email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={defaults.email}
            required
            maxLength={254}
            className="min-h-11"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="s-topic">{t("topic")}</Label>
        <select
          id="s-topic"
          name="topic"
          defaultValue="account"
          className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-base sm:text-sm"
        >
          {SUPPORT_TOPICS.map((k) => (
            <option key={k} value={k}>
              {t(`topics.${k}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="s-message">{t("message")}</Label>
        <Textarea
          id="s-message"
          name="message"
          required
          minLength={10}
          maxLength={3000}
          rows={6}
          aria-describedby="s-message-h"
        />
        <p id="s-message-h" className="text-xs text-muted-foreground">
          {t("messageHint")}
        </p>
      </div>
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {t(`errors.${error}` as "errors.unknown")}
        </p>
      ) : null}
      <Button type="submit" className="min-h-11" disabled={pending}>
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {t("send")}
      </Button>
    </form>
  );
}
