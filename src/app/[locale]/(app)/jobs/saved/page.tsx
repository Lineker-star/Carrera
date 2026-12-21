import { Bookmark } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { JobCard } from "@/features/jobs/job-card";
import { SaveJobButton } from "@/features/jobs/job-actions";
import { requireOnboardedUser } from "@/server/auth/guards";
import { listMySavedJobs } from "@/server/queries/jobs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/jobs/saved">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "jobs" });
  return { title: t("savedTitle") };
}

export default async function SavedJobsPage({
  params,
}: PageProps<"/[locale]/jobs/saved">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/jobs/saved");
  const [t, rows] = await Promise.all([
    getTranslations("jobs"),
    listMySavedJobs(),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("savedTitle")}</h1>
      {rows.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title={t("savedEmptyTitle")}
          description={t("savedEmptyBody")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((j) => (
            <JobCard
              key={j.id}
              job={{ ...j, org_name: j.org_name, org_verified: j.org_verified }}
              action={<SaveJobButton jobId={j.id} saved signedIn />}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
