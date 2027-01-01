import { notFound } from "next/navigation";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { canDuplicate, toJobForm } from "@/features/jobs/job-defaults";
import { JobForm, JobStatusActions } from "@/features/jobs/job-form";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/server/auth/guards";
import { getJobForEdit } from "@/server/queries/jobs";
import { getOrgContext } from "@/server/queries/orgs";
import {
  getJobFeaturedUntil,
  listProducts,
  paymentsLive,
} from "@/server/queries/payments";

export default async function EditJobPage({
  params,
}: PageProps<"/[locale]/org/[slug]/jobs/[id]">) {
  const { locale, slug, id } = await params;
  setRequestLocale(locale);
  const user = await requireUser(`/org/${slug}/jobs/${id}`);
  const { org, role } = await getOrgContext(slug, user.id);
  if (!["owner", "admin", "recruiter"].includes(role)) notFound();
  const data = await getJobForEdit(id);
  if (!data || data.job.org_id !== org.id) notFound();
  const { job } = data;
  const [t, tj] = await Promise.all([
    getTranslations("jobs.form"),
    getTranslations("jobs"),
  ]);
  const initial = toJobForm(data);
  const [featuredUntil, featuredProducts, live, tf, fmt] = await Promise.all([
    getJobFeaturedUntil(id),
    listProducts("featured_job"),
    paymentsLive(),
    getTranslations("payments.featured"),
    getFormatter(),
  ]);
  const featuredProduct = featuredProducts[0];
  const locked = job.status === "pending_review" || job.status === "closed";
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="flex flex-wrap items-center gap-3 text-sm">
          <span className="rounded-full bg-muted px-3 py-1 font-semibold">
            {tj(`status.${job.status}`)}
          </span>
          <Link href={`/org/${slug}/jobs/${id}/ats`} className="underline">
            {t("viewPipeline")}
          </Link>
          <Link href={`/j/${id}`} className="underline">
            {t("preview")}
          </Link>
          {canDuplicate(job.status) ? (
            <Link
              href={`/org/${slug}/jobs/new?from=${id}`}
              className="underline"
            >
              {t("duplicate")}
            </Link>
          ) : null}
          {job.status === "published" && featuredProduct && live ? (
            <Link
              href={{
                pathname: `/checkout/${featuredProduct.id}`,
                query: { org: org.id, job: id },
              }}
              className="underline"
            >
              {featuredUntil ? tf("extend") : tf("cta")}
            </Link>
          ) : null}
          {featuredUntil ? (
            <span className="rounded-full bg-highlight/20 px-3 py-1 text-xs font-semibold">
              {tf("until", {
                date: fmt.dateTime(new Date(featuredUntil), {
                  dateStyle: "medium",
                }),
              })}
            </span>
          ) : null}
        </p>
        {job.review_notes ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/40 p-3 text-sm"
          >
            {t("reviewNotes", { notes: job.review_notes })}
          </p>
        ) : null}
        {job.status === "pending_review" ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t("inReview")}
          </p>
        ) : null}
        <JobStatusActions jobId={id} orgSlug={slug} status={job.status} />
      </div>
      <JobForm
        orgId={org.id}
        orgSlug={slug}
        initial={initial}
        locked={locked}
      />
    </div>
  );
}
