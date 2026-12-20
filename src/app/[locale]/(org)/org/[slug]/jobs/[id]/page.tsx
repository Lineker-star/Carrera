import { notFound } from "next/navigation";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import {
  JobForm,
  JobStatusActions,
  type JobFormInitial,
} from "@/features/jobs/job-form";
import type { ScreeningQuestion } from "@/features/jobs/schemas";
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
  const initial: JobFormInitial = {
    id: job.id,
    title: job.title,
    description: job.description,
    responsibilities: job.responsibilities,
    requirements: job.requirements,
    type: job.type,
    workplace: job.workplace,
    region: job.region ?? "",
    city: job.city ?? "",
    salary_min_minor: job.salary_min_minor?.toString() ?? "",
    salary_max_minor: job.salary_max_minor?.toString() ?? "",
    salary_period: job.salary_period,
    salary_visible: job.salary_visible,
    experience_level: job.experience_level ?? "",
    education_level: job.education_level ?? "",
    openings: String(job.openings),
    apply_method: job.apply_method as "platform",
    apply_url: job.apply_url ?? "",
    screening_questions:
      job.screening_questions as unknown as ScreeningQuestion[],
    expires_days: "30",
    skills: data.skills
      .filter((s) => s.skills)
      .map((s) => ({
        skill: s.skills as unknown as {
          id: string;
          slug: string;
          name: { en: string; fr: string };
        },
        required: s.required,
        minLevel: s.min_level,
      })),
  };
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
