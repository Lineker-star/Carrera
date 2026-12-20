import type { Metadata } from "next";
import {
  getFormatter,
  getLocale,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import {
  LiveToggle,
  ReconcileButton,
} from "@/features/payments/finance-actions";
import { minorToMajor } from "@/lib/money";
import { requirePlatformRole } from "@/server/auth/guards";
import { getFinanceOverview, paymentsLive } from "@/server/queries/payments";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/payments">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "payments.admin" });
  return { title: t("title") };
}

export default async function AdminPaymentsPage({
  params,
}: PageProps<"/[locale]/admin/payments">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { roles } = await requirePlatformRole(["admin", "finance"]);
  const [t, ts, format, overview, live] = await Promise.all([
    getTranslations("payments.admin"),
    getTranslations("payments.order.status"),
    getFormatter(),
    getFinanceOverview(30),
    paymentsLive(),
  ]);
  const loc = (await getLocale()) === "en" ? "en" : "fr";
  const money = (n: number) =>
    format.number(minorToMajor(n, "XAF"), {
      style: "currency",
      currency: "XAF",
      maximumFractionDigits: 0,
    });
  const s = overview.summary;
  const balanced = s.debits === s.credits && overview.unbalanced === 0;
  const kpis = [
    ["gross", money(s.gross)],
    ["fees", money(s.fees)],
    ["platformRevenue", money(s.platformRevenue)],
    ["instructorLiability", money(s.instructorLiability)],
    ["pendingPayouts", money(s.pendingPayouts)],
  ] as const;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{t("title")}</h1>
          <p className="mt-1 text-muted-foreground">{t("intro")}</p>
        </div>
        <ReconcileButton />
      </div>
      <LiveToggle live={live} canToggle={roles.includes("admin")} />
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {kpis.map(([k, v]) => (
          <div key={k} className="rounded-xl border bg-card p-4">
            <dt className="text-xs text-muted-foreground">{t(`kpi.${k}`)}</dt>
            <dd className="mt-1 text-lg font-bold">{v}</dd>
          </div>
        ))}
      </dl>
      <p
        role="status"
        className={
          balanced
            ? "text-sm font-medium text-success"
            : "text-sm font-medium text-destructive"
        }
        data-testid="ledger-status"
      >
        {balanced
          ? t("ledgerBalanced", {
              debits: money(s.debits),
              credits: money(s.credits),
            })
          : t("ledgerUnbalanced", { count: overview.unbalanced })}
        {overview.unprocessedEvents > 0
          ? ` · ${t("unprocessed", { count: overview.unprocessedEvents })}`
          : ""}
      </p>
      <section aria-labelledby="ord" className="space-y-3">
        <h2 id="ord" className="text-lg font-semibold">
          {t("orders")}
        </h2>
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left">
              <tr>
                {(
                  ["date", "item", "amount", "provider", "status"] as const
                ).map((c) => (
                  <th key={c} scope="col" className="p-3 font-semibold">
                    {t(`cols.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {overview.orders.map((o) => (
                <tr key={o.id}>
                  <td className="p-3 whitespace-nowrap">
                    {format.dateTime(new Date(o.created_at), {
                      dateStyle: "short",
                      timeStyle: "short",
                      timeZone: "Africa/Douala",
                    })}
                  </td>
                  <td className="p-3">{o.name[loc]}</td>
                  <td className="p-3 whitespace-nowrap">
                    {money(o.amount_minor)}
                  </td>
                  <td className="p-3">
                    {[o.provider, o.channel].filter(Boolean).join(" · ") || "—"}
                  </td>
                  <td className="p-3">{ts(o.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
