"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import {
  staffSendCode,
  staffSignIn,
  staffVerifyCode,
} from "@/server/actions/staff";
import { captchaRequired, Turnstile } from "./turnstile";

type Step = "password" | "code";

/** Staff sign-in with two factors: password, then a one-time code emailed to the staff address. */
export function StaffSignInForm({ token }: { token: string }) {
  const t = useTranslations("staff");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [step, setStep] = useState<Step>("password");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [captcha, setCaptcha] = useState<string | undefined>();
  const [widgetKey, setWidgetKey] = useState(0);
  const needsCaptcha = captchaRequired();
  const onToken = useCallback((v: string | undefined) => setCaptcha(v), []);

  const refreshCaptcha = () => {
    setCaptcha(undefined);
    setWidgetKey((k) => k + 1);
  };
  const message = (code: string) =>
    code === "rate_limited"
      ? t("tooMany")
      : code === "session_expired"
        ? t("expired")
        : code === "send_failed"
          ? t("sendFailed")
          : code === "email_not_configured"
            ? t("emailNotConfigured")
            : code === "captcha_failed"
              ? t(needsCaptcha ? "captchaRetry" : "captchaMissing")
              : t("error");

  async function sendCode() {
    const res = await staffSendCode({ token });
    if (res.ok) {
      setInfo(t("codeSent"));
      return true;
    }
    setError(message(res.error.code));
    return false;
  }

  const blocked = pending || (needsCaptcha && step === "password" && !captcha);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setError(null);
        setInfo(null);
        start(async () => {
          if (step === "password") {
            const res = await staffSignIn({
              token,
              email: String(f.get("email") ?? ""),
              password: String(f.get("password") ?? ""),
              captchaToken: captcha,
            });
            refreshCaptcha();
            if (!res.ok) return void setError(message(res.error.code));
            if (res.data.step === "done") {
              router.replace(res.data.next);
              router.refresh();
              return;
            }
            setStep("code");
            await sendCode();
            return;
          }
          const res = await staffVerifyCode({
            token,
            code: String(f.get("code") ?? ""),
          });
          if (res.ok) {
            router.replace(res.data.next);
            router.refresh();
            return;
          }
          setError(message(res.error.code));
        });
      }}
    >
      {step === "password" ? (
        <>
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
        </>
      ) : (
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">{t("codeIntro")}</p>
          <Label htmlFor="staff-code">{t("code")}</Label>
          <Input
            id="staff-code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            autoFocus
            className="min-h-11 text-center text-lg tracking-[0.4em]"
          />
        </div>
      )}
      {info ? (
        <p role="status" className="text-sm text-brand-text">
          {info}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={blocked} className="min-h-11 w-full">
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {step === "password" ? t("continue") : t("verify")}
      </Button>
      {step === "code" ? (
        <Button
          type="button"
          variant="ghost"
          className="min-h-11 w-full"
          disabled={pending}
          onClick={() => {
            setError(null);
            setInfo(null);
            start(async () => void (await sendCode()));
          }}
        >
          {t("resend")}
        </Button>
      ) : null}
    </form>
  );
}
