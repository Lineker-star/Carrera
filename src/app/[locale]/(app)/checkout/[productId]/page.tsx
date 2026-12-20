import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getFormatter,
  getLocale,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { CheckoutForm } from "@/features/payments/checkout-form";
import { Link, redirect } from "@/i18n/navigation";
import { minorToMajor } from "@/lib/money";
import { requireUser } from "@/server/auth/guards";
import { availableChannels } from "@/server/payments/service";
import { getProduct, paymentsLive } from "@/server/queries/payments";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/checkout/[productId]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "payments.checkout" });
  return { title: t("title"), robots: { index: false } };
}

const uuid = /^[0-9a-f-]{36}$/;

export default async function CheckoutPage({
  params,
  searchParams,
}: PageProps<"/[locale]/checkout/[productId]">) {
  const { locale, productId } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  if (!uuid.test(productId)) notFound();
  const org =
    typeof sp.org === "string" && uuid.test(sp.org) ? sp.org : undefined;
  const job =
    typeof sp.job === "string" && uuid.test(sp.job) ? sp.job : undefined;
  const user = await requireUser(`/checkout/${productId}`);
  const product = await getProduct(productId);
  if (!product) notFound();
  if (product.kind === "job_pack" && !org) notFound();
  if (product.kind === "featured_job" && !job) notFound();

  const [t, format, live] = await Promise.all([
    getTranslations("payments.checkout"),
    getFormatter(),
    paymentsLive(),
  ]);
  const loc = (await getLocale()) === "en" ? "en" : "fr";
  const amount = format.number(
    minorToMajor(product.price_minor, product.currency),
    {
      style: "currency",
      currency: product.currency,
      maximumFractionDigits: product.currency === "XAF" ? 0 : 2,
    },
  );
  const channels = availableChannels();
  if (product.kind === "course" && product.ref_id) {
    // already enrolled: nothing to buy
    const { createClient } = await import("@/server/supabase/server");
    const supabase = await createClient();
    const { data: enrolled } = await supabase
      .from("enrollments")
      .select("id, courses(slug)")
      .eq("course_id", product.ref_id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (enrolled?.courses?.slug)
      return redirect({ href: `/learn/${enrolled.courses.slug}`, locale });
  }
  return (
    <div className="mx-auto max-w-xl space-y-6 p-4 md:p-8">
      <header>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
      </header>
      <section
        aria-labelledby="summary"
        className="rounded-2xl border bg-card p-5"
      >
        <h2 id="summary" className="sr-only">
          {t("summary")}
        </h2>
        <p className="font-semibold">{product.name[loc]}</p>
        <p className="mt-1 text-2xl font-bold">{amount}</p>
      </section>
      {!live ? (
        <p
          role="status"
          className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground"
        >
          {t("notLive")}
        </p>
      ) : channels.length === 0 ? (
        <p
          role="status"
          className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground"
        >
          {t("noChannels")}
        </p>
      ) : (
        <CheckoutForm
          productId={product.id}
          orgId={org}
          jobId={job}
          channels={channels}
          amountLabel={amount}
        />
      )}
      <p className="text-center text-sm">
        <Link href="/orders" className="underline">
          {t("myOrders")}
        </Link>
      </p>
    </div>
  );
}
