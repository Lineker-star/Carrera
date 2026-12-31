import { Flag } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { ReportActions } from "@/features/jobs/admin-actions";
import { Link } from "@/i18n/navigation";
import { requirePlatformRole } from "@/server/auth/guards";
import { openReports } from "@/server/queries/jobs";

/** Types `remove_content()` can take down. Users are suspended from their own admin page instead. */
const REMOVABLE = new Set([
  "job",
  "course",
  "post",
  "comment",
  "question",
  "answer",
  "startup",
]);

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/reports">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "jobs.admin" });
  return { title: t("reportsTitle") };
}

export default async function AdminReportsPage({
  params,
}: PageProps<"/[locale]/admin/reports">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin", "moderator"]);
  const [t, tr, format, reports] = await Promise.all([
    getTranslations("jobs.admin"),
    getTranslations("jobs.report"),
    getFormatter(),
    openReports(),
  ]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t("reportsTitle")}</h1>
        <p className="mt-1 text-muted-foreground">
          {t("reportsSubtitle", { count: reports.length })}
        </p>
      </div>
      {reports.length === 0 ? (
        <EmptyState
          icon={Flag}
          title={t("reportsEmptyTitle")}
          description={t("reportsEmptyBody")}
        />
      ) : (
        <ul className="space-y-4">
          {reports.map((r) => (
            <li key={r.id} className="space-y-3 rounded-xl border bg-card p-4">
              <div>
                <h2 className="text-lg font-semibold">{r.target_label}</h2>
                <p className="text-sm text-muted-foreground">
                  {tr(`reasons.${r.reason}` as never)} ·{" "}
                  {t("onTarget", { count: r.reports_on_target })} ·{" "}
                  {format.dateTime(new Date(r.created_at), {
                    dateStyle: "medium",
                  })}
                </p>
              </div>
              {r.details ? (
                <p className="text-sm whitespace-pre-line">{r.details}</p>
              ) : null}
              {r.target_type === "user" ? (
                <Link
                  className="text-sm underline"
                  href={`/admin/users/${r.target_id}`}
                >
                  {t("viewTarget")}
                </Link>
              ) : null}
              {r.target_type === "job" ? (
                <a
                  className="text-sm underline"
                  href={`/${locale}/j/${r.target_id}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("viewTarget")}
                </a>
              ) : null}
              <ReportActions
                reportId={r.id}
                canTakedown={REMOVABLE.has(r.target_type)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
