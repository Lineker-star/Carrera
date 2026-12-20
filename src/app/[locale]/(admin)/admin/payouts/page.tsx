import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { PayoutActions } from "@/features/payments/finance-actions";
import { minorToMajor } from "@/lib/money";
import { requirePlatformRole } from "@/server/auth/guards";
import { listPayouts } from "@/server/queries/payments";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/payouts">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "payments.admin" });
  return { title: t("payoutsTitle") };
}

export default async function AdminPayoutsPage({
  params,
}: PageProps<"/[locale]/admin/payouts">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin", "finance"]);
  const [t, te, format, payouts] = await Promise.all([
    getTranslations("payments.admin"),
    getTranslations("payments.earnings.status"),
    getFormatter(),
    listPayouts(),
  ]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t("payoutsTitle")}</h1>
        <p className="mt-1 text-muted-foreground">{t("payoutsIntro")}</p>
      </div>
      {payouts.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          {t("noPayouts")}
        </p>
      ) : (
        <ul className="space-y-3">
          {payouts.map((p) => (
            <li
              key={p.id}
              className="space-y-3 rounded-xl border bg-card p-4"
              data-testid="payout-row"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {p.instructor} ·{" "}
                  {format.number(minorToMajor(p.amount_minor, p.currency), {
                    style: "currency",
                    currency: p.currency,
                    maximumFractionDigits: 0,
                  })}
                </p>
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">
                  {te(p.status as "requested")}
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                {p.method === "mtn_momo" ? "MTN Mobile Money" : "Orange Money"}{" "}
                · {p.destination} ·{" "}
                {format.dateTime(new Date(p.created_at), {
                  dateStyle: "medium",
                  timeZone: "Africa/Douala",
                })}
                {p.note ? ` · ${p.note}` : ""}
                {p.payout_ref ? ` · ${p.payout_ref}` : ""}
              </p>
              <PayoutActions id={p.id} status={p.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
