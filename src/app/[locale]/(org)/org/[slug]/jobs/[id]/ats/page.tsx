import { Download } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { AtsBoard } from "@/features/jobs/ats-board";
import { InviteCandidateButton } from "@/features/jobs/talent-actions";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { requireUser } from "@/server/auth/guards";
import {
  getJobForEdit,
  listJobApplications,
  matchCandidates,
} from "@/server/queries/jobs";
import { getOrgContext, listMembers } from "@/server/queries/orgs";

export default async function AtsPage({
  params,
}: PageProps<"/[locale]/org/[slug]/jobs/[id]/ats">) {
  const { locale, slug, id } = await params;
  setRequestLocale(locale);
  const user = await requireUser(`/org/${slug}/jobs/${id}/ats`);
  const { org, role } = await getOrgContext(slug, user.id);
  if (!["owner", "admin", "recruiter"].includes(role)) notFound();
  const data = await getJobForEdit(id);
  if (!data || data.job.org_id !== org.id) notFound();
  const verified = org.verification === "verified";
  const [t, rows, members, suggested] = await Promise.all([
    getTranslations("jobs.ats"),
    listJobApplications(id),
    listMembers(org.id),
    data.job.status === "published" ? matchCandidates(id) : Promise.resolve([]),
  ]);
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <Link
          href={`/org/${slug}/jobs`}
          className="text-sm text-muted-foreground hover:underline"
        >
          {t("back")}
        </Link>
        <h2 className="text-xl font-semibold">
          {t("title", { title: data.job.title })}
        </h2>
        {rows.some((r) => r.status !== "withdrawn") ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2">
            <a
              href={`/api/jobs/${id}/applicants?locale=${locale}`}
              className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
            >
              <Download aria-hidden="true" />
              {t("export")}
            </a>
            <p className="max-w-prose text-xs text-muted-foreground">
              {t("exportHint")}
            </p>
          </div>
        ) : null}
      </header>
      <AtsBoard
        rows={rows}
        interviewers={members.map((m) => ({
          user_id: m.user_id,
          display_name: m.display_name,
        }))}
      />
      {suggested.length ? (
        <section aria-labelledby="sug" className="space-y-2">
          <h3 id="sug" className="text-lg font-semibold">
            {t("suggested")}
          </h3>
          <p className="text-sm text-muted-foreground">{t("suggestedHint")}</p>
          <ul className="space-y-2">
            {suggested.map((c) => (
              <li
                key={c.user_id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3"
              >
                <div>
                  <p className="font-medium">
                    {c.full_name ?? "—"}{" "}
                    <span className="text-sm font-semibold text-brand-text">
                      {c.score}%
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {[c.headline, c.city].filter(Boolean).join(" · ")} ·{" "}
                    {t("matchedSkills", { have: c.matched, total: c.total })}
                  </p>
                </div>
                {verified ? (
                  <InviteCandidateButton jobId={id} userId={c.user_id} />
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
