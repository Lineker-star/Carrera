import { Check } from "lucide-react";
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
  getMySubscription,
  listProducts,
  paymentsLive,
} from "@/server/queries/payments";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/plus">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "payments.plus" });
  return { title: t("title") };
}

export default async function PlusPage({
  params,
}: PageProps<"/[locale]/plus">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser("/plus");
  const [t, format, products, sub, live] = await Promise.all([
    getTranslations("payments.plus"),
    getFormatter(),
    listProducts("subscription"),
    getMySubscription(user.id),
    paymentsLive(),
  ]);
  const product = products[0];
  if (!product) notFound();
  const loc = (await getLocale()) === "en" ? "en" : "fr";
  const price = format.number(
    minorToMajor(product.price_minor, product.currency),
    {
      style: "currency",
      currency: product.currency,
      maximumFractionDigits: 0,
    },
  );
  const benefits = ["ai", "visibility", "cv"] as const;
  return (
    <div className="mx-auto max-w-xl space-y-6 p-4 md:p-8">
      <header>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("intro")}</p>
      </header>
      {sub ? (
        <p
          role="status"
          className="rounded-xl border border-success/40 bg-success/10 p-4 text-sm font-medium"
        >
          {t("active", {
            date: format.dateTime(new Date(sub.current_period_end), {
              dateStyle: "long",
              timeZone: "Africa/Douala",
            }),
          })}
        </p>
      ) : null}
      <section
        className="space-y-4 rounded-2xl border bg-card p-6"
        aria-labelledby="plus-plan"
      >
        <h2 id="plus-plan" className="text-lg font-semibold">
          {product.name[loc]}
        </h2>
        <p className="text-3xl font-bold">
          {price}{" "}
          <span className="text-base font-normal text-muted-foreground">
            {t("perMonth")}
          </span>
        </p>
        <ul className="space-y-2 text-sm">
          {benefits.map((b) => (
            <li key={b} className="flex items-start gap-2">
              <Check
                className="mt-0.5 size-4 shrink-0 text-success"
                aria-hidden="true"
              />
              {t(`benefits.${b}`)}
            </li>
          ))}
        </ul>
        {live ? (
          <Link
            href={`/checkout/${product.id}`}
            className={cn(buttonVariants({ size: "lg" }), "min-h-12 w-full")}
          >
            {sub ? t("extend") : t("subscribe")}
          </Link>
        ) : (
          <p className="text-sm text-muted-foreground">{t("soon")}</p>
        )}
      </section>
    </div>
  );
}
