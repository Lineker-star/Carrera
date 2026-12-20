import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Money } from "@/features/gigs/money";
import { DisputeActions } from "@/features/gigs/dispute-actions";
import { requirePlatformRole } from "@/server/auth/guards";
import { listGigDisputes } from "@/server/queries/gigs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/disputes">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "gigs.disputes" });
  return { title: t("title") };
}

export default async function AdminDisputesPage({
  params,
}: PageProps<"/[locale]/admin/disputes">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin", "finance"]);
  const [t, rows] = await Promise.all([
    getTranslations("gigs.disputes"),
    listGigDisputes(),
  ]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("intro")}</p>
      </div>
      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          {t("none")}
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((d) => (
            <li key={d.id} className="space-y-3 rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{d.title}</span>
                <span className="font-semibold">
                  <Money amount={d.amount_minor} currency={d.currency} />
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                {t("client")}: {d.client.name ?? "—"} · {t("worker")}:{" "}
                {d.worker.name ?? "—"}
              </p>
              <p className="text-sm">
                {t("brief")}: {d.brief}
              </p>
              {d.delivery_note ? (
                <p className="text-sm">
                  {t("delivery")}: {d.delivery_note}
                </p>
              ) : null}
              <p className="text-sm">
                {t("reason")}: {d.dispute_reason}
              </p>
              <DisputeActions milestoneId={d.id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
