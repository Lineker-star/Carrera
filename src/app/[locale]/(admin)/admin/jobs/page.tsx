import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { JobReviewActions } from "@/features/jobs/admin-actions";
import { Link } from "@/i18n/navigation";
import { requirePlatformRole } from "@/server/auth/guards";
import { moderationQueue } from "@/server/queries/jobs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/jobs">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "jobs.admin" });
  return { title: t("queueTitle") };
}

export default async function AdminJobsPage({
  params,
}: PageProps<"/[locale]/admin/jobs">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin", "moderator"]);
  const [t, tj, queue] = await Promise.all([
    getTranslations("jobs.admin"),
    getTranslations("jobs"),
    moderationQueue(),
  ]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t("queueTitle")}</h1>
        <p className="mt-1 text-muted-foreground">
          {t("queueSubtitle", { count: queue.length })}
        </p>
      </div>
      {queue.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title={t("queueEmptyTitle")}
          description={t("queueEmptyBody")}
        />
      ) : (
        <ul className="space-y-4">
          {queue.map((j) => (
            <li key={j.id} className="space-y-3 rounded-xl border bg-card p-4">
              <div>
                <h2 className="text-lg font-semibold">{j.title}</h2>
                <p className="text-sm text-muted-foreground">
                  <Link href={`/admin/orgs`} className="underline">
                    {j.org_name}
                  </Link>{" "}
                  · {tj(`types.${j.type}`)} · {j.city}
                  {j.org_verified ? ` · ${tj("verifiedEmployer")}` : ""}
                </p>
              </div>
              <p className="text-sm">
                <strong>{t("risk", { score: j.risk_score })}</strong>
                {j.risk_flags.length
                  ? ` — ${j.risk_flags.map((f) => t(`flags.${f}` as never)).join(", ")}`
                  : ""}
              </p>
              <p className="line-clamp-6 text-sm whitespace-pre-line">
                {j.description}
              </p>
              {j.apply_url ? (
                <p className="text-xs break-all text-muted-foreground">
                  {j.apply_url}
                </p>
              ) : null}
              <JobReviewActions jobId={j.id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
