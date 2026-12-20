import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getFormatter,
  getLocale,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { minorToMajor } from "@/lib/money";
import { cn } from "@/lib/utils";
import { requireUser } from "@/server/auth/guards";
import {
  getOrgBilling,
  listProducts,
  paymentsLive,
} from "@/server/queries/payments";
import { getOrgContext } from "@/server/queries/orgs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/org/[slug]/billing">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "payments.billing" });
  return { title: t("title"), robots: { index: false } };
}

export default async function BillingPage({
  params,
}: PageProps<"/[locale]/org/[slug]/billing">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const user = await requireUser(`/org/${slug}/billing`);
  const { org, role } = await getOrgContext(slug, user.id);
  if (role !== "owner" && role !== "admin") notFound();
  const [t, ts, format, billing, packs, live] = await Promise.all([
    getTranslations("payments.billing"),
    getTranslations("payments.order.status"),
    getFormatter(),
    getOrgBilling(org.id),
    listProducts("job_pack"),
    paymentsLive(),
  ]);
  const loc = (await getLocale()) === "en" ? "en" : "fr";
  const money = (n: number, c: string) =>
    format.number(minorToMajor(n, c), {
      style: "currency",
      currency: c,
      maximumFractionDigits: 0,
    });
  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">{t("creditsTitle")}</h2>
        <p className="text-3xl font-bold" data-testid="job-credits">
          {billing.credits}
        </p>
        <p className="text-sm text-muted-foreground">
          {t("creditsHint", { free: org.verification === "verified" ? 10 : 3 })}
        </p>
      </section>
      <section aria-labelledby="packs" className="space-y-3">
        <h2 id="packs" className="text-lg font-semibold">
          {t("packs")}
        </h2>
        {!live ? (
          <p className="text-sm text-muted-foreground">{t("soon")}</p>
        ) : null}
        <ul className="grid gap-3 sm:grid-cols-2">
          {packs.map((p) => (
            <li
              key={p.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border bg-card p-5"
            >
              <div>
                <p className="font-semibold">{p.name[loc]}</p>
                <p className="mt-1 text-2xl font-bold">
                  {money(p.price_minor, p.currency)}
                </p>
              </div>
              {live ? (
                <Link
                  href={{
                    pathname: `/checkout/${p.id}`,
                    query: { org: org.id },
                  }}
                  className={cn(buttonVariants(), "min-h-11")}
                >
                  {t("buy")}
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="hist" className="space-y-3">
        <h2 id="hist" className="text-lg font-semibold">
          {t("history")}
        </h2>
        {billing.orders.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="divide-y rounded-xl border bg-card text-sm">
            {billing.orders.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/orders/${o.id}`}
                  className="flex flex-wrap justify-between gap-2 p-3 hover:bg-muted/50"
                >
                  <span>
                    {o.name[loc]} ·{" "}
                    <span className="text-muted-foreground">
                      {format.dateTime(new Date(o.created_at), {
                        dateStyle: "medium",
                        timeZone: "Africa/Douala",
                      })}
                    </span>
                  </span>
                  <span className="font-semibold">
                    {money(o.amount_minor, o.currency)} · {ts(o.status)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
