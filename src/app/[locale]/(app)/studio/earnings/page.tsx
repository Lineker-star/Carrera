import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { PayoutForm } from "@/features/payments/earnings-forms";
import { Link } from "@/i18n/navigation";
import { minorToMajor } from "@/lib/money";
import { requireOnboardedUser } from "@/server/auth/guards";
import { getEarnings } from "@/server/queries/payments";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/studio/earnings">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "payments.earnings" });
  return { title: t("title"), robots: { index: false } };
}

export default async function EarningsPage({
  params,
}: PageProps<"/[locale]/studio/earnings">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/studio/earnings");
  const [t, format, e] = await Promise.all([
    getTranslations("payments.earnings"),
    getFormatter(),
    getEarnings(),
  ]);
  const money = (n: number) =>
    format.number(minorToMajor(n, "XAF"), {
      style: "currency",
      currency: "XAF",
      maximumFractionDigits: 0,
    });
  const stats = [
    ["available", e.available],
    ["pending", e.pending],
    ["paidOut", e.paidOut],
    ["lifetime", e.lifetime],
  ] as const;
  return (
    <div className="mx-auto max-w-3xl space-y-8 p-4 md:p-8">
      <header>
        <p className="text-sm">
          <Link href="/studio" className="underline">
            {t("back")}
          </Link>
        </p>
        <h1 className="mt-2 text-2xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("intro")}</p>
      </header>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-xl border bg-card p-4">
            <dt className="text-xs text-muted-foreground">{t(`stats.${k}`)}</dt>
            <dd className="mt-1 text-xl font-bold">{money(v)}</dd>
          </div>
        ))}
      </dl>
      <section
        aria-labelledby="po"
        className="space-y-3 rounded-2xl border bg-card p-5"
      >
        <h2 id="po" className="text-lg font-semibold">
          {t("requestTitle")}
        </h2>
        <PayoutForm available={e.available} />
      </section>
      <section aria-labelledby="pol" className="space-y-3">
        <h2 id="pol" className="text-lg font-semibold">
          {t("payouts")}
        </h2>
        {e.payouts.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noPayouts")}</p>
        ) : (
          <ul className="space-y-2">
            {e.payouts.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3 text-sm"
              >
                <span>
                  {format.dateTime(new Date(p.created_at), {
                    dateStyle: "medium",
                    timeZone: "Africa/Douala",
                  })}
                  {p.note ? ` · ${p.note}` : ""}
                  {p.payout_ref ? ` · ${p.payout_ref}` : ""}
                </span>
                <span className="font-semibold">
                  {money(p.amount_minor)} ·{" "}
                  {t(`status.${p.status as "requested"}`)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="led" className="space-y-3">
        <h2 id="led" className="text-lg font-semibold">
          {t("ledger")}
        </h2>
        {e.entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noEntries")}</p>
        ) : (
          <ul className="divide-y rounded-xl border bg-card text-sm">
            {e.entries.map((l) => (
              <li key={l.id} className="flex justify-between gap-3 p-3">
                <span className="text-muted-foreground">
                  {format.dateTime(new Date(l.created_at), {
                    dateStyle: "medium",
                    timeZone: "Africa/Douala",
                  })}
                  {l.memo ? ` · ${l.memo}` : ""}
                </span>
                <span
                  className={
                    l.direction === "credit"
                      ? "font-semibold text-success"
                      : "font-semibold"
                  }
                >
                  {l.direction === "credit" ? "+" : "−"}
                  {money(l.amount_minor)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
