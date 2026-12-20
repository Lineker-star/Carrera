import { FileText } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { minorToMajor } from "@/lib/money";
import { requireOnboardedUser } from "@/server/auth/guards";
import { myGigQuotes } from "@/server/queries/gigs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/gigs/quotes">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "gigs.quote" });
  return { title: t("listTitle"), robots: { index: false } };
}

export default async function QuotesPage({
  params,
}: PageProps<"/[locale]/gigs/quotes">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/gigs/quotes");
  const [t, format, rows] = await Promise.all([
    getTranslations("gigs.quote"),
    getFormatter(),
    myGigQuotes(),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("listTitle")}</h1>
      {rows.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {rows.map((r) => (
            <li key={r.id}>
              <Link
                href={`/gigs/quotes/${r.id}`}
                className="flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-muted/40"
              >
                <span className="min-w-0">
                  <span className="block font-semibold">{r.listing_title}</span>
                  <span className="block text-sm text-muted-foreground">
                    {r.i_am_client ? t("worker") : t("client")}:{" "}
                    {r.other.name ?? t("unknownMember")}
                    {r.total_minor
                      ? ` · ${format.number(minorToMajor(r.total_minor, r.currency), { style: "currency", currency: r.currency, maximumFractionDigits: 0 })}`
                      : ""}
                  </span>
                </span>
                <Badge variant="secondary">
                  {t(`status.${r.status as "requested"}`)}
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
