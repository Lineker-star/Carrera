import { Landmark } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Badge } from "@/components/ui/badge";
import { IntroForm } from "@/features/hub/intro-parts";
import { InvestorForm } from "@/features/hub/profile-forms";
import { minorToMajor } from "@/lib/money";
import { requireOnboardedUser } from "@/server/auth/guards";
import {
  listInvestors,
  myInvestorProfile,
  myStartups,
} from "@/server/queries/hub";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/hub/investors">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "hub.investors" });
  return { title: t("title"), robots: { index: false } };
}

export default async function InvestorsPage({
  params,
}: PageProps<"/[locale]/hub/investors">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/hub/investors");
  const [t, format, investors, mine, startups] = await Promise.all([
    getTranslations("hub.investors"),
    getFormatter(),
    listInvestors(),
    myInvestorProfile(),
    myStartups(),
  ]);
  const published = startups
    .filter((s) => s.status === "published")
    .map((s) => ({ id: s.id, name: s.name }));
  const money = (n: number, c: string) =>
    format.number(minorToMajor(n, c), {
      style: "currency",
      currency: c,
      maximumFractionDigits: 0,
    });
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <p className="text-sm text-muted-foreground">{t("intro")}</p>
      {investors.length === 0 ? (
        <EmptyState
          icon={Landmark}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {investors.map((i) => (
            <li key={i.id} className="space-y-2 rounded-xl border bg-card p-4">
              <h2 className="font-semibold">{i.firm}</h2>
              {i.bio ? (
                <p className="text-sm text-muted-foreground">{i.bio}</p>
              ) : null}
              <p className="text-sm">
                {i.ticket_min_minor != null || i.ticket_max_minor != null
                  ? `${t("ticket")}: ${i.ticket_min_minor != null ? money(i.ticket_min_minor, i.currency) : "…"} – ${i.ticket_max_minor != null ? money(i.ticket_max_minor, i.currency) : "…"}`
                  : ""}
              </p>
              <p className="flex flex-wrap gap-1">
                {i.stages.map((s) => (
                  <Badge key={s} variant="secondary">
                    {t(`stageNames.${s as "idea"}`)}
                  </Badge>
                ))}
                {i.sectors.map((s) => (
                  <Badge key={s} variant="outline">
                    {s}
                  </Badge>
                ))}
              </p>
              <IntroForm kind="investor" toUserId={i.id} startups={published} />
            </li>
          ))}
        </ul>
      )}
      <InvestorForm profile={mine} />
    </div>
  );
}
