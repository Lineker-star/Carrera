import { Coins } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getLocale,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Badge } from "@/components/ui/badge";
import { minorToMajor } from "@/lib/money";
import { requireOnboardedUser } from "@/server/auth/guards";
import { listFunding } from "@/server/queries/hub";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/hub/funding">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "hub.funding" });
  return { title: t("title"), robots: { index: false } };
}

export default async function FundingPage({
  params,
}: PageProps<"/[locale]/hub/funding">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/hub/funding");
  const loc = (await getLocale()) === "en" ? "en" : "fr";
  const [t, format, rows] = await Promise.all([
    getTranslations("hub.funding"),
    getFormatter(),
    listFunding(),
  ]);
  const money = (n: number, c: string) =>
    format.number(minorToMajor(n, c), {
      style: "currency",
      currency: c,
      maximumFractionDigits: 0,
    });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <p className="text-sm text-muted-foreground">{t("intro")}</p>
      {rows.length === 0 ? (
        <EmptyState
          icon={Coins}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((f) => (
            <li key={f.id} className="space-y-2 rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="font-semibold">{f.title[loc]}</h2>
                <Badge variant="outline">{t(`kinds.${f.kind}`)}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">{f.organization}</p>
              <p className="text-sm whitespace-pre-wrap">
                {f.description[loc]}
              </p>
              <p className="text-sm">
                {f.amount_min_minor != null || f.amount_max_minor != null
                  ? `${t("amount")}: ${f.amount_min_minor != null ? money(f.amount_min_minor, f.currency) : "…"} – ${f.amount_max_minor != null ? money(f.amount_max_minor, f.currency) : "…"}`
                  : ""}
                {f.deadline
                  ? ` · ${t("deadline")}: ${format.dateTime(new Date(f.deadline), { dateStyle: "medium", timeZone: "UTC" })}`
                  : ` · ${t("noDeadline")}`}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("verifiedOn", {
                  date: format.dateTime(new Date(f.verified_on), {
                    dateStyle: "medium",
                    timeZone: "UTC",
                  }),
                })}
              </p>
              <a
                href={f.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center text-sm font-medium text-brand-text underline"
              >
                {t("apply")}
                <span className="sr-only"> {t("opensNewTab")}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
