import { Bell } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { AlertControls } from "@/features/jobs/job-actions";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { listMyAlerts } from "@/server/queries/jobs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/jobs/alerts">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "jobs.alerts" });
  return { title: t("title") };
}

export default async function AlertsPage({
  params,
}: PageProps<"/[locale]/jobs/alerts">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { user } = await requireOnboardedUser("/jobs/alerts");
  const [t, format, alerts] = await Promise.all([
    getTranslations("jobs.alerts"),
    getFormatter(),
    listMyAlerts(user.id),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <p className="text-sm text-muted-foreground">{t("intro")}</p>
      {alerts.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {alerts.map((a) => (
            <li key={a.id} className="space-y-2 rounded-xl border bg-card p-4">
              <div>
                <p className="font-semibold">{a.name}</p>
                <p className="text-xs text-muted-foreground">
                  {a.query ? `“${a.query}” · ` : ""}
                  {a.last_sent_at
                    ? t("lastSent", {
                        date: format.dateTime(new Date(a.last_sent_at), {
                          dateStyle: "medium",
                        }),
                      })
                    : t("neverSent")}
                </p>
              </div>
              <AlertControls
                id={a.id}
                active={a.active}
                frequency={a.frequency as "daily"}
              />
            </li>
          ))}
        </ul>
      )}
      <Link href="/jobs" className="text-sm underline">
        {t("backToSearch")}
      </Link>
    </div>
  );
}
