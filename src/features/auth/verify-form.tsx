"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link, useRouter } from "@/i18n/navigation";
import { resendPhoneOtp, verifyPhoneOtp } from "@/server/actions/auth";
import { otpSchema } from "./schemas";
import { captchaRequired, Turnstile } from "./turnstile";

const form = z.object({ code: otpSchema });

export function VerifyForm({
  masked,
  next,
}: {
  masked: string;
  next?: string;
}) {
  const t = useTranslations("auth");
  const e = useTranslations("errors");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [token, setToken] = useState<string | undefined>();
  const [widgetKey, setWidgetKey] = useState(0);
  const needsCaptcha = captchaRequired();
  const refreshCaptcha = useCallback(() => {
    setToken(undefined);
    setWidgetKey((k) => k + 1);
  }, []);

  const f = useForm<z.infer<typeof form>>({
    resolver: zodResolver(form),
    defaultValues: { code: "" },
  });

  const onSubmit = f.handleSubmit(({ code }) => {
    setError(null);
    setResent(false);
    start(async () => {
      const res = await verifyPhoneOtp({ code, next });
      if (res.ok) {
        router.replace(res.data.next);
        router.refresh();
        return;
      }
      setError(res.error.code);
    });
  });

  const onResend = () => {
    setError(null);
    start(async () => {
      const res = await resendPhoneOtp({ captchaToken: token });
      if (res.ok) setResent(true);
      else setError(res.error.code);
      refreshCaptcha();
    });
  };

  const msg = (code: string) => e(code as Parameters<typeof e>[0]);

  return (
    <div className="space-y-5">
      <p className="text-muted-foreground">
        {t("verify.sent", { phone: masked })}
      </p>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="code">{t("verify.label")}</Label>
          <Input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            className="text-center font-mono text-2xl tracking-[0.5em]"
            aria-invalid={Boolean(f.formState.errors.code)}
            {...f.register("code")}
          />
          {f.formState.errors.code ? (
            <p role="alert" className="text-sm text-destructive">
              {msg("invalid_code")}
            </p>
          ) : null}
        </div>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {t("verify.submit")}
        </Button>
      </form>

      {error ? (
        <p
          role="alert"
          className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
        >
          {msg(error)}
        </p>
      ) : null}
      {resent ? (
        <p role="status" className="text-sm text-brand-text">
          {t("verify.resent")}
        </p>
      ) : null}

      <div className="space-y-3 border-t pt-4">
        <Turnstile key={widgetKey} onToken={setToken} />
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onResend}
            disabled={pending || (needsCaptcha && !token)}
          >
            {t("verify.resend")}
          </Button>
          <Link href="/sign-in" className="text-muted-foreground underline">
            {t("verify.change")}
          </Link>
        </div>
      </div>
    </div>
  );
}
