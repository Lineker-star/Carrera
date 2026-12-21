import { ClipboardList } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { listMyApplications } from "@/server/queries/jobs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/applications">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "jobs.applications" });
  return { title: t("title") };
}

export default async function ApplicationsPage({
  params,
}: PageProps<"/[locale]/applications">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/applications");
  const [t, ts, format, rows] = await Promise.all([
    getTranslations("jobs.applications"),
    getTranslations("jobs.pipeline"),
    getFormatter(),
    listMyApplications(),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      {rows.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((a) => (
            <li key={a.id} className="rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link
                    href={`/applications/${a.id}`}
                    className="font-semibold hover:underline"
                  >
                    {a.job_title}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {a.org_name} ·{" "}
                    {t("appliedOn", {
                      date: format.dateTime(new Date(a.created_at), {
                        dateStyle: "medium",
                      }),
                    })}
                  </p>
                </div>
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">
                  {ts(a.status)}
                </span>
              </div>
              {a.next_interview ? (
                <p className="mt-2 text-sm text-brand-text">
                  {t("interviewOn", {
                    date: format.dateTime(new Date(a.next_interview), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }),
                  })}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
