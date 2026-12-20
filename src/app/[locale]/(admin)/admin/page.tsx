import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requirePlatformRole } from "@/server/auth/guards";
import { getKpis } from "@/server/queries/admin";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.dashboard" });
  return { title: t("title"), robots: { index: false } };
}

const CARDS = [
  ["users_total", "/admin/users"],
  ["users_7d", "/admin/users"],
  ["users_suspended", "/admin/users"],
  ["orgs_verified", "/admin/orgs"],
  ["orgs_pending", "/admin/orgs"],
  ["jobs_published", "/admin/jobs"],
  ["jobs_review", "/admin/jobs"],
  ["applications_7d", null],
  ["courses_published", "/admin/courses"],
  ["courses_review", "/admin/courses"],
  ["enrollments_7d", null],
  ["messages_7d", null],
  ["reports_open", "/admin/reports"],
] as const;

export default async function AdminDashboardPage({
  params,
}: PageProps<"/[locale]/admin">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin", "moderator", "support", "finance"]);
  const [t, format, kpis] = await Promise.all([
    getTranslations("admin.dashboard"),
    getFormatter(),
    getKpis(),
  ]);
  if (!kpis) notFound();
  const max = Math.max(1, ...kpis.signups_by_day.map((d) => d.count));
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {CARDS.map(([key, href]) => {
          const body = (
            <>
              <span className="block text-3xl font-bold tabular-nums">
                {format.number(kpis[key])}
              </span>
              <span className="text-sm text-muted-foreground">{t(key)}</span>
            </>
          );
          return (
            <li key={key}>
              {href ? (
                <Link
                  href={href}
                  className="block min-h-11 rounded-xl border bg-card p-4 hover:bg-muted/50"
                >
                  {body}
                </Link>
              ) : (
                <div className="rounded-xl border bg-card p-4">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      <section aria-labelledby="signups" className="space-y-3">
        <h2 id="signups" className="text-lg font-semibold">
          {t("signups")}
        </h2>
        <ol className="flex h-40 items-end gap-1 rounded-xl border bg-card p-4">
          {kpis.signups_by_day.map((d) => (
            <li
              key={d.day}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1"
            >
              <span className="text-[10px] text-muted-foreground tabular-nums">
                {d.count}
              </span>
              <span
                className="w-full rounded-t bg-brand"
                style={{ height: `${Math.max(4, (d.count / max) * 100)}%` }}
                role="img"
                aria-label={t("signupBar", {
                  date: format.dateTime(new Date(d.day), {
                    month: "short",
                    day: "numeric",
                  }),
                  count: d.count,
                })}
              />
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
