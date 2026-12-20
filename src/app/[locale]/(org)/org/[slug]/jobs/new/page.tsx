import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EMPTY_JOB } from "@/features/jobs/job-defaults";
import { JobForm } from "@/features/jobs/job-form";
import { requireUser } from "@/server/auth/guards";
import { getOrgContext } from "@/server/queries/orgs";

export default async function NewJobPage({
  params,
}: PageProps<"/[locale]/org/[slug]/jobs/new">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const user = await requireUser(`/org/${slug}/jobs/new`);
  const { org, role } = await getOrgContext(slug, user.id);
  if (!["owner", "admin", "recruiter"].includes(role)) notFound();
  const t = await getTranslations("jobs.form");
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">{t("newTitle")}</h2>
      <JobForm
        orgId={org.id}
        orgSlug={slug}
        initial={{ ...EMPTY_JOB, city: org.city ?? "" }}
        locked={false}
      />
    </div>
  );
}
