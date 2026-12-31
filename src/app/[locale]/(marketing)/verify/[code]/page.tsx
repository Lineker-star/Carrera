import { ClientMessages } from "@/i18n/client-messages-provider";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BadgeCheck, Download, ShieldAlert, ShieldX } from "lucide-react";
import type { Metadata } from "next";
import QRCode from "qrcode";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { ShareButtons } from "@/features/passport/share-buttons";
import { linkedInCertUrl } from "@/lib/credentials";
import { publicEnv } from "@/lib/env";
import { checkCredential } from "@/server/queries/passport";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/verify/[code]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "passport.verify" });
  return { title: t("title"), robots: { index: false } };
}

export default async function VerifyCredentialPage({
  params,
}: PageProps<"/[locale]/verify/[code]">) {
  const { locale, code } = await params;
  setRequestLocale(locale);
  const l = (locale === "en" ? "en" : "fr") as "en" | "fr";
  const [t, format, check] = await Promise.all([
    getTranslations("passport.verify"),
    getFormatter(),
    checkCredential(code),
  ]);
  const url = `${publicEnv().NEXT_PUBLIC_SITE_URL}/${locale}/verify/${code.toUpperCase()}`;
  const c = check.credential;
  const good = check.state === "valid";
  const qr = good
    ? await QRCode.toDataURL(url, { margin: 1, width: 192 })
    : null;
  const Icon = good
    ? BadgeCheck
    : check.state === "not_found" || check.state === "tampered"
      ? ShieldX
      : ShieldAlert;

  return (
    <ClientMessages ns={["passport.share"]}>
      <div className="mx-auto max-w-xl space-y-6 px-4 py-10">
        <div
          role="status"
          className={`flex items-center gap-3 rounded-xl border p-4 ${good ? "border-brand bg-brand/10" : "border-destructive/50 bg-destructive/10"}`}
        >
          <Icon className="size-8 shrink-0" aria-hidden="true" />
          <div>
            <h1 className="text-xl font-bold">
              {t(`state.${check.state}.title`)}
            </h1>
            <p className="text-sm">{t(`state.${check.state}.body`)}</p>
          </div>
        </div>

        {c && check.state !== "tampered" ? (
          <section className="space-y-4 rounded-xl border bg-card p-5">
            <dl className="grid gap-3 text-sm sm:grid-cols-[9rem_1fr]">
              <dt className="text-muted-foreground">{t("credential")}</dt>
              <dd className="font-medium">{c.title[l]}</dd>
              <dt className="text-muted-foreground">{t("holder")}</dt>
              <dd>{c.holder_name ?? "—"}</dd>
              <dt className="text-muted-foreground">{t("issuer")}</dt>
              <dd>{c.issuer_name}</dd>
              <dt className="text-muted-foreground">{t("issued")}</dt>
              <dd>
                {format.dateTime(new Date(c.issued_at), { dateStyle: "long" })}
              </dd>
              {c.expires_at ? (
                <>
                  <dt className="text-muted-foreground">{t("expires")}</dt>
                  <dd>
                    {format.dateTime(new Date(c.expires_at), {
                      dateStyle: "long",
                    })}
                  </dd>
                </>
              ) : null}
              {c.revoked_reason ? (
                <>
                  <dt className="text-muted-foreground">
                    {t("revokedReason")}
                  </dt>
                  <dd>{c.revoked_reason}</dd>
                </>
              ) : null}
              <dt className="text-muted-foreground">{t("code")}</dt>
              <dd className="font-mono">{c.code}</dd>
            </dl>
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element -- generated data URL, not a remote asset
              <img
                src={qr}
                alt={t("qrAlt")}
                width={192}
                height={192}
                className="mx-auto rounded-lg border bg-white p-1"
              />
            ) : null}
          </section>
        ) : null}

        {good && c ? (
          <div className="space-y-3">
            <a
              href={`/api/certificates/${c.code}?lang=${l}`}
              target="_blank"
              rel="noopener"
              className={cn(buttonVariants(), "min-h-11")}
            >
              <Download aria-hidden="true" />
              {t("downloadPdf")}
            </a>
            <ShareButtons url={url} text={c.title[l]} />
            <a
              href={linkedInCertUrl({
                name: c.title[l],
                organization: c.issuer_name,
                issuedAt: new Date(c.issued_at),
                certUrl: url,
                certId: c.code,
              })}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex min-h-11 items-center text-sm underline"
            >
              {t("addToLinkedIn")}
            </a>
          </div>
        ) : null}
      </div>
    </ClientMessages>
  );
}
