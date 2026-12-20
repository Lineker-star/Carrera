import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ListingForm } from "@/features/gigs/listing-form";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { myGigListings } from "@/server/queries/gigs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/gigs/mine">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "gigs.listing" });
  return { title: t("mineTitle"), robots: { index: false } };
}

export default async function MyListingsPage({
  params,
}: PageProps<"/[locale]/gigs/mine">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/gigs/mine");
  const [t, listings] = await Promise.all([
    getTranslations("gigs.listing"),
    myGigListings(),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("mineTitle")}</h1>
      <p className="text-sm text-muted-foreground">{t("mineIntro")}</p>
      <p>
        <Link
          href="/studio/earnings"
          className="inline-flex min-h-11 items-center font-medium text-brand-text underline"
        >
          {t("earnings")}
        </Link>
      </p>
      {listings.map((l) => (
        <ListingForm key={l.id} listing={l} />
      ))}
      <ListingForm />
    </div>
  );
}
