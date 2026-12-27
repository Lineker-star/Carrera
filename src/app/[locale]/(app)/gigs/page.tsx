import { PartnerBanner } from "@/features/partners/partner-banner";
import { PartnerServices } from "@/features/partners/partner-services";
import { Hammer } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { minorToMajor } from "@/lib/money";
import { requireOnboardedUser } from "@/server/auth/guards";
import { GIG_CATEGORIES } from "@/features/gigs/categories";
import { listGigs } from "@/server/queries/gigs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/gigs">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "gigs" });
  return { title: t("title"), robots: { index: false } };
}

export default async function GigsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/gigs">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/gigs");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const category =
    typeof sp.category === "string" &&
    (GIG_CATEGORIES as readonly string[]).includes(sp.category)
      ? sp.category
      : "";
  const [t, tl, format, gigs] = await Promise.all([
    getTranslations("gigs"),
    getTranslations("gigs.listing"),
    getFormatter(),
    listGigs(q, category),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <p className="text-sm text-muted-foreground">{t("intro")}</p>
      <form role="search" className="grid gap-2 sm:grid-cols-[1fr_12rem_auto]">
        <label htmlFor="gig-q" className="sr-only">
          {t("searchLabel")}
        </label>
        <Input
          id="gig-q"
          name="q"
          defaultValue={q}
          placeholder={t("searchPlaceholder")}
          className="min-h-11"
        />
        <label htmlFor="gig-cat" className="sr-only">
          {tl("category")}
        </label>
        <select
          id="gig-cat"
          name="category"
          defaultValue={category}
          className="min-h-11 rounded-lg border bg-background px-2 text-sm"
        >
          <option value="">{t("allCategories")}</option>
          {GIG_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {tl(`categories.${c}`)}
            </option>
          ))}
        </select>
        <Button type="submit" className="min-h-11">
          {t("search")}
        </Button>
      </form>
      {gigs.length === 0 ? (
        <EmptyState
          icon={Hammer}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {gigs.map((g) => (
            <li key={g.id}>
              <Link
                href={`/gigs/${g.id}`}
                className="block space-y-1 rounded-xl border bg-card p-4 hover:bg-muted/40"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="font-semibold">{g.title}</span>
                  <Badge variant="outline">
                    {tl(`categories.${g.category as "other"}`)}
                  </Badge>
                </span>
                <span className="block text-sm text-muted-foreground">
                  {g.worker.name ?? t("unknownMember")}
                  {g.city ? ` · ${g.city}` : ""}
                  {g.rating.count > 0
                    ? ` · ★ ${g.rating.avg} (${g.rating.count})`
                    : ""}
                </span>
                <span className="block text-sm font-medium">
                  {t("from")}{" "}
                  {format.number(minorToMajor(g.base_price_minor, g.currency), {
                    style: "currency",
                    currency: g.currency,
                    maximumFractionDigits: 0,
                  })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <PartnerServices />
      <PartnerBanner variant="gigs" />
    </div>
  );
}
