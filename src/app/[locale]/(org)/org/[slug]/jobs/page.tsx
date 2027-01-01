import { Copy } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { canDuplicate } from "@/features/jobs/job-defaults";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { requireUser } from "@/server/auth/guards";
import { listOrgJobs } from "@/server/queries/jobs";
import { getOrgContext } from "@/server/queries/orgs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/org/[slug]/jobs">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "jobs.org" });
  return { title: t("title") };
}

export default async function OrgJobsPage({
  params,
}: PageProps<"/[locale]/org/[slug]/jobs">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const user = await requireUser(`/org/${slug}/jobs`);
  const { org, role } = await getOrgContext(slug, user.id);
  const canPost = ["owner", "admin", "recruiter"].includes(role);
  const [t, tj, format, jobs] = await Promise.all([
    getTranslations("jobs.org"),
    getTranslations("jobs"),
    getFormatter(),
    listOrgJobs(org.id),
  ]);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{t("title")}</h2>
        {canPost ? (
          <Link
            href={`/org/${slug}/jobs/new`}
            className={cn(buttonVariants(), "min-h-11")}
          >
            {t("new")}
          </Link>
        ) : null}
      </div>
      {org.verification !== "verified" ? (
        <p role="note" className="rounded-lg border border-dashed p-3 text-sm">
          {t("unverifiedNote")}
        </p>
      ) : null}
      {jobs.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="space-y-2">
          {jobs.map((j) => (
            <li
              key={j.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4"
            >
              <div>
                <Link
                  href={`/org/${slug}/jobs/${j.id}`}
                  className="font-semibold hover:underline"
                >
                  {j.title}
                </Link>
                <p className="text-xs text-muted-foreground">
                  <span className="me-2 rounded-full bg-muted px-2 py-0.5 font-medium">
                    {tj(`status.${j.status}`)}
                  </span>
                  {t("stats", {
                    apps: j.application_count,
                    views: j.view_count,
                  })}
                  {j.expires_at
                    ? ` · ${t("expires", { date: format.dateTime(new Date(j.expires_at), { dateStyle: "medium" }) })}`
                    : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {canPost && canDuplicate(j.status) ? (
                  <Link
                    href={`/org/${slug}/jobs/new?from=${j.id}`}
                    aria-label={t("duplicateJob", { title: j.title })}
                    className={cn(
                      buttonVariants({ variant: "ghost", size: "sm" }),
                      "min-h-11",
                    )}
                  >
                    <Copy aria-hidden="true" />
                    {t("duplicate")}
                  </Link>
                ) : null}
                <Link
                  href={`/org/${slug}/jobs/${j.id}/ats`}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "min-h-11",
                  )}
                >
                  {t("pipeline", { count: j.application_count })}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
