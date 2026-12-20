import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { RequestQuoteForm } from "@/features/gigs/quote-parts";
import { PersonName } from "@/features/network/post-parts";
import { Link } from "@/i18n/navigation";
import { minorToMajor } from "@/lib/money";
import { requireOnboardedUser } from "@/server/auth/guards";
import { getGig } from "@/server/queries/gigs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/gigs/[id]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "gigs" });
  return { title: t("title"), robots: { index: false } };
}

export default async function GigPage({
  params,
}: PageProps<"/[locale]/gigs/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const { user } = await requireOnboardedUser(`/gigs/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [t, tl, format, gig] = await Promise.all([
    getTranslations("gigs"),
    getTranslations("gigs.listing"),
    getFormatter(),
    getGig(id),
  ]);
  if (!gig) notFound();
  const mine = gig.worker_id === user.id;
  return (
    <div className="space-y-4">
      <Link
        href="/gigs"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("back")}
      </Link>
      <article className="space-y-3 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h1 className="text-xl font-bold">{gig.title}</h1>
          <Badge variant="outline">
            {tl(`categories.${gig.category as "other"}`)}
          </Badge>
        </div>
        <p className="text-sm">
          <PersonName person={gig.worker} />
          {gig.city ? ` · ${gig.city}` : ""}
          {gig.rating.count > 0
            ? ` · ★ ${gig.rating.avg} (${gig.rating.count})`
            : ""}
        </p>
        <p className="text-sm whitespace-pre-wrap">{gig.description}</p>
        <p className="font-semibold">
          {t("from")}{" "}
          {format.number(minorToMajor(gig.base_price_minor, gig.currency), {
            style: "currency",
            currency: gig.currency,
            maximumFractionDigits: 0,
          })}
        </p>
        <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
          {t("escrowNote")}
        </p>
      </article>
      {mine ? (
        <p className="text-sm text-muted-foreground">{t("yourListing")}</p>
      ) : gig.my_quote_id ? (
        <Link
          href={`/gigs/quotes/${gig.my_quote_id}`}
          className="inline-flex min-h-11 items-center font-medium text-brand-text underline"
        >
          {t("openYourQuote")}
        </Link>
      ) : (
        <RequestQuoteForm listingId={gig.id} />
      )}
      <section aria-labelledby="reviews-h" className="space-y-2">
        <h2 id="reviews-h" className="text-lg font-semibold">
          {t("reviews")}
        </h2>
        {gig.reviews.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noReviews")}</p>
        ) : (
          <ul className="space-y-2">
            {gig.reviews.map((r, i) => (
              <li key={i} className="rounded-lg border bg-card p-3 text-sm">
                <p className="font-medium">
                  ★ {r.rating} · {r.reviewer.name ?? t("unknownMember")}
                </p>
                {r.body ? (
                  <p className="mt-1 whitespace-pre-wrap">{r.body}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
