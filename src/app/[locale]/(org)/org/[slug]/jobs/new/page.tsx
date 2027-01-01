import { notFound } from "next/navigation";
import { z } from "zod";
import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  canDuplicate,
  EMPTY_JOB,
  toJobCopy,
} from "@/features/jobs/job-defaults";
import { JobForm } from "@/features/jobs/job-form";
import { requireUser } from "@/server/auth/guards";
import { getJobForEdit } from "@/server/queries/jobs";
import { getOrgContext } from "@/server/queries/orgs";

export default async function NewJobPage({
  params,
  searchParams,
}: PageProps<"/[locale]/org/[slug]/jobs/new">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const user = await requireUser(`/org/${slug}/jobs/new`);
  const { org, role } = await getOrgContext(slug, user.id);
  if (!["owner", "admin", "recruiter"].includes(role)) notFound();
  const { from } = await searchParams;
  const source =
    from === undefined
      ? null
      : z.uuid().safeParse(from).success
        ? await getJobForEdit(from as string)
        : null;
  if (
    from !== undefined &&
    (!source ||
      source.job.org_id !== org.id ||
      !canDuplicate(source.job.status))
  )
    notFound();
  const t = await getTranslations("jobs.form");
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">{t("newTitle")}</h2>
      {source ? (
        <p role="note" className="rounded-lg bg-muted p-3 text-sm">
          {t("copyNote", { title: source.job.title })}
        </p>
      ) : null}
      <JobForm
        key={source?.job.id ?? "new"}
        orgId={org.id}
        orgSlug={slug}
        initial={
          source ? toJobCopy(source) : { ...EMPTY_JOB, city: org.city ?? "" }
        }
        locked={false}
      />
    </div>
  );
}
