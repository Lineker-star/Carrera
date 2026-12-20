import type { Metadata } from "next";
import {
  getFormatter,
  getLocale,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { minorToMajor } from "@/lib/money";
import { requireUser } from "@/server/auth/guards";
import { listMyOrders } from "@/server/queries/payments";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/orders">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "payments.orders" });
  return { title: t("title"), robots: { index: false } };
}

export default async function OrdersPage({
  params,
}: PageProps<"/[locale]/orders">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireUser("/orders");
  const [t, ts, format, orders] = await Promise.all([
    getTranslations("payments.orders"),
    getTranslations("payments.order.status"),
    getFormatter(),
    listMyOrders(),
  ]);
  const loc = (await getLocale()) === "en" ? "en" : "fr";
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-8">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      {orders.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="space-y-2">
          {orders.map((o) => (
            <li key={o.id}>
              <Link
                href={`/orders/${o.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-4 hover:bg-muted/50"
              >
                <span>
                  <span className="block font-semibold">{o.name[loc]}</span>
                  <span className="text-sm text-muted-foreground">
                    {format.dateTime(new Date(o.created_at), {
                      dateStyle: "medium",
                      timeZone: "Africa/Douala",
                    })}
                    {o.receipt_no ? ` · ${o.receipt_no}` : ""}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block font-semibold">
                    {format.number(minorToMajor(o.amount_minor, o.currency), {
                      style: "currency",
                      currency: o.currency,
                      maximumFractionDigits: 0,
                    })}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {ts(o.status)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
