"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import { staffSignIn } from "@/server/actions/staff";
import { captchaRequired, Turnstile } from "./turnstile";

export function StaffSignInForm({ token }: { token: string }) {
  const t = useTranslations("staff");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [captcha, setCaptcha] = useState<string | undefined>();
  const [widgetKey, setWidgetKey] = useState(0);
  const needsCaptcha = captchaRequired();
  const onToken = useCallback((v: string | undefined) => setCaptcha(v), []);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
          const res = await staffSignIn({
            token,
            email: String(f.get("email") ?? ""),
            password: String(f.get("password") ?? ""),
            captchaToken: captcha,
          });
          if (res.ok) {
            router.replace(res.data.next);
            router.refresh();
            return;
          }
          setCaptcha(undefined);
          setWidgetKey((k) => k + 1);
          setError(
            res.error.code === "rate_limited"
              ? t("tooMany")
              : res.error.code === "captcha_failed"
                ? t(needsCaptcha ? "captchaRetry" : "captchaMissing")
                : t("error"),
          );
        });
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="staff-email">{t("email")}</Label>
        <Input
          id="staff-email"
          name="email"
          type="email"
          autoComplete="username"
          required
          className="min-h-11"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="staff-password">{t("password")}</Label>
        <Input
          id="staff-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="min-h-11"
        />
      </div>
      <Turnstile key={widgetKey} onToken={onToken} />
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button
        type="submit"
        disabled={pending || (needsCaptcha && !captcha)}
        className="min-h-11 w-full"
      >
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {t("submit")}
      </Button>
    </form>
  );
}
