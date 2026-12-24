"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Mail, MessageSquare } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link, useRouter } from "@/i18n/navigation";
import { publicEnv } from "@/lib/env";
import { requestPhoneOtp, startGoogleSignIn } from "@/server/actions/auth";
import { requestLoginCode, verifyLoginCode } from "@/server/actions/email-auth";
import { emailSchema } from "./schemas";
import { captchaRequired, Turnstile } from "./turnstile";

const phoneForm = z.object({
  phone: z.string().trim().min(1, "invalid_phone"),
});
const emailForm = z.object({ email: emailSchema });

export function SignInForm({ next }: { next?: string }) {
  const t = useTranslations("auth");
  const e = useTranslations("errors");
  const tc = useTranslations("consent");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [codeFor, setCodeFor] = useState<string | null>(null);
  const [token, setToken] = useState<string | undefined>();
  const [widgetKey, setWidgetKey] = useState(0);
  const needsCaptcha = captchaRequired();
  const canSubmit = !pending && (!needsCaptcha || Boolean(token));
  const googleEnabled = publicEnv().NEXT_PUBLIC_GOOGLE_AUTH_ENABLED;

  const phone = useForm<z.infer<typeof phoneForm>>({
    resolver: zodResolver(phoneForm),
    defaultValues: { phone: "" },
  });
  const email = useForm<z.infer<typeof emailForm>>({
    resolver: zodResolver(emailForm),
    defaultValues: { email: "" },
  });

  const refreshCaptcha = useCallback(() => {
    setToken(undefined);
    setWidgetKey((k) => k + 1);
  }, []);

  const onPhone = phone.handleSubmit((values) => {
    setError(null);
    start(async () => {
      const res = await requestPhoneOtp({
        phone: values.phone,
        captchaToken: token,
      });
      if (res.ok) {
        router.push({
          pathname: "/verify",
          query: next ? { next } : undefined,
        });
        return;
      }
      setError(res.error.code);
      refreshCaptcha();
    });
  });

  const onEmail = email.handleSubmit((values) => {
    setError(null);
    start(async () => {
      const res = await requestLoginCode({ email: values.email, next });
      if (res.ok) {
        if (res.data.via === "code") setCodeFor(res.data.email);
        else setSentTo(res.data.email);
        return;
      }
      setError(res.error.code);
      refreshCaptcha();
    });
  });

  const onGoogle = () => {
    setError(null);
    start(async () => {
      const res = await startGoogleSignIn({ next });
      if (res.ok) window.location.assign(res.data.url);
      else setError(res.error.code);
    });
  };

  const fieldError = (code?: string) =>
    code ? e(code as Parameters<typeof e>[0]) : null;

  if (codeFor) {
    return (
      <CodeStep email={codeFor} next={next} onBack={() => setCodeFor(null)} />
    );
  }

  if (sentTo) {
    return (
      <div role="status" className="space-y-2 text-center">
        <Mail className="mx-auto size-10 text-brand-text" aria-hidden="true" />
        <h2 className="text-xl font-bold">{t("emailSent.title")}</h2>
        <p className="text-muted-foreground">
          {t("emailSent.body", { email: sentTo })}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {googleEnabled ? (
        <>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={onGoogle}
            disabled={pending}
          >
            {t("google")}
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            {t("or")}
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      ) : null}
      <Tabs
        defaultValue="email"
        onValueChange={() => {
          setError(null);
          refreshCaptcha();
        }}
      >
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="email">
            <Mail className="size-4" aria-hidden="true" />
            {t("tabs.email")}
          </TabsTrigger>
          <TabsTrigger value="phone">
            <MessageSquare className="size-4" aria-hidden="true" />
            {t("tabs.phone")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="phone">
          <form onSubmit={onPhone} noValidate className="mt-4 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="phone">{t("phone.label")}</Label>
              <Input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="6 99 00 00 01"
                aria-invalid={Boolean(phone.formState.errors.phone)}
                aria-describedby="phone-help"
                {...phone.register("phone")}
              />
              <p id="phone-help" className="text-sm text-muted-foreground">
                {t("phone.help")}
              </p>
              {phone.formState.errors.phone ? (
                <p role="alert" className="text-sm text-destructive">
                  {fieldError("invalid_phone")}
                </p>
              ) : null}
            </div>
            <Turnstile key={`p-${widgetKey}`} onToken={setToken} />
            <Button type="submit" className="w-full" disabled={!canSubmit}>
              {pending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : null}
              {t("phone.submit")}
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="email">
          <form onSubmit={onEmail} noValidate className="mt-4 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">{t("email.label")}</Label>
              <Input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="name@example.com"
                aria-invalid={Boolean(email.formState.errors.email)}
                {...email.register("email")}
              />
              {email.formState.errors.email ? (
                <p role="alert" className="text-sm text-destructive">
                  {fieldError("invalid_email")}
                </p>
              ) : null}
            </div>
            <Turnstile key={`e-${widgetKey}`} onToken={setToken} />
            <Button type="submit" className="w-full" disabled={!canSubmit}>
              {pending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : null}
              {t("email.submit")}
            </Button>
          </form>
        </TabsContent>
      </Tabs>

      <p className="text-xs text-muted-foreground">
        {tc.rich("signIn", {
          terms: (chunks) => (
            <Link href="/legal/terms" className="underline">
              {chunks}
            </Link>
          ),
          privacy: (chunks) => (
            <Link href="/legal/privacy" className="underline">
              {chunks}
            </Link>
          ),
        })}
      </p>

      {error ? (
        <p
          role="alert"
          className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
        >
          {fieldError(error)}
        </p>
      ) : null}
    </div>
  );
}

function CodeStep({
  email,
  next,
  onBack,
}: {
  email: string;
  next?: string;
  onBack: () => void;
}) {
  const t = useTranslations("auth");
  const e = useTranslations("errors");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [code, setCode] = useState("");
  const msg = (c: string) => e(c as Parameters<typeof e>[0]);

  const submit = (value: string) => {
    setError(null);
    start(async () => {
      const res = await verifyLoginCode({ email, code: value, next });
      if (res.ok) {
        router.replace(res.data.next);
        router.refresh();
        return;
      }
      setError(res.error.code);
    });
  };
  const resend = () => {
    setError(null);
    setResent(false);
    start(async () => {
      const res = await requestLoginCode({ email, next });
      if (res.ok) setResent(true);
      else setError(res.error.code);
    });
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1 text-center">
        <Mail className="mx-auto size-10 text-brand-text" aria-hidden="true" />
        <h2 className="text-xl font-bold">{t("code.title")}</h2>
        <p className="text-muted-foreground">{t("code.body", { email })}</p>
      </div>
      <form
        noValidate
        className="space-y-4"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (/^\d{6}$/.test(code)) submit(code);
          else setError("invalid_code");
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="login-code">{t("verify.label")}</Label>
          <Input
            id="login-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            value={code}
            onChange={(ev) => {
              const v = ev.target.value.replace(/\D/g, "").slice(0, 6);
              setCode(v);
              if (v.length === 6) submit(v);
            }}
            className="text-center font-mono text-2xl tracking-[0.5em]"
          />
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
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-sm">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={resend}
          disabled={pending}
        >
          {t("verify.resend")}
        </Button>
        <Button
          type="button"
          variant="link"
          size="sm"
          className="text-muted-foreground"
          onClick={onBack}
        >
          {t("code.change")}
        </Button>
      </div>
    </div>
  );
}
