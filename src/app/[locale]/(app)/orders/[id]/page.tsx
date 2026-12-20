import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getFormatter,
  getLocale,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { OrderStatus } from "@/features/payments/order-status";
import { Link } from "@/i18n/navigation";
import { minorToMajor } from "@/lib/money";
import { requireUser } from "@/server/auth/guards";
import { getOrder } from "@/server/queries/payments";
import { createClient } from "@/server/supabase/server";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/orders/[id]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "payments.order" });
  return { title: t("title"), robots: { index: false } };
}

export default async function OrderPage({
  params,
}: PageProps<"/[locale]/orders/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  await requireUser(`/orders/${id}`);
  const order = await getOrder(id);
  if (!order) notFound();
  const [t, format] = await Promise.all([
    getTranslations("payments.order"),
    getFormatter(),
  ]);
  const loc = (await getLocale()) === "en" ? "en" : "fr";

  let nextHref: string | null = "/dashboard";
  let retryHref: string | null = order.product ? null : "/orders";
  if (order.product?.kind === "course" && order.product.ref_id) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("courses")
      .select("slug")
      .eq("id", order.product.ref_id)
      .maybeSingle();
    nextHref = data ? `/learn/${data.slug}` : "/learn";
    retryHref = data ? `/courses/${data.slug}` : "/learn";
  } else if (order.product?.kind === "gig_milestone") {
    const quoteId = (order.metadata as { quote_id?: string } | null)?.quote_id;
    nextHref = quoteId ? `/gigs/quotes/${quoteId}` : "/gigs/quotes";
    retryHref = nextHref;
  } else if (order.product?.kind === "subscription") {
    nextHref = "/assistant";
    retryHref = "/plus";
  } else if (
    order.product?.kind === "job_pack" ||
    order.product?.kind === "featured_job"
  ) {
    const supabase = await createClient();
    const { data } = order.org_id
      ? await supabase
          .from("organizations")
          .select("slug")
          .eq("id", order.org_id)
          .maybeSingle()
      : { data: null };
    nextHref = data ? `/org/${data.slug}/billing` : "/dashboard";
    retryHref = nextHref;
  }

  const rows: [string, string][] = [
    [t("item"), order.product?.name[loc] ?? "—"],
    [
      t("amount"),
      format.number(minorToMajor(order.amount_minor, order.currency), {
        style: "currency",
        currency: order.currency,
        maximumFractionDigits: 0,
      }),
    ],
    [
      t("date"),
      format.dateTime(new Date(order.created_at), {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Africa/Douala",
      }),
    ],
    ...(order.receipt_no
      ? ([[t("receiptNo"), order.receipt_no]] as [string, string][])
      : []),
  ];
  return (
    <div className="mx-auto max-w-xl space-y-6 p-4 md:p-8">
      <header>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
      </header>
      <OrderStatus
        orderId={order.id}
        initialStatus={order.status}
        channel={order.channel}
        phone={order.phone_masked}
        nextHref={nextHref}
        retryHref={retryHref}
      />
      <dl className="divide-y rounded-2xl border bg-card text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 p-3">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="text-right font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="text-center text-sm">
        <Link href="/orders" className="underline">
          {t("allOrders")}
        </Link>
      </p>
    </div>
  );
}
