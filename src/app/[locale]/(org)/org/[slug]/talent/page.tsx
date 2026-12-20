import { Users } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InviteCandidateButton } from "@/features/jobs/talent-actions";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/server/auth/guards";
import { listOrgPublishedJobs, searchTalent } from "@/server/queries/jobs";
import { getOrgContext } from "@/server/queries/orgs";

export default async function TalentPage({
  params,
  searchParams,
}: PageProps<"/[locale]/org/[slug]/talent">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const l = locale === "en" ? "en" : "fr";
  const sp = await searchParams;
  const user = await requireUser(`/org/${slug}/talent`);
  const { org, role } = await getOrgContext(slug, user.id);
  if (!["owner", "admin", "recruiter"].includes(role)) notFound();
  const t = await getTranslations("jobs.talent");
  const verified = org.verification === "verified";
  if (!verified) {
    return (
      <div className="space-y-3">
        <h2 className="text-xl font-semibold">{t("title")}</h2>
        <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          {t("needsVerification")}
        </p>
        <Link href={`/org/${slug}/settings`} className="text-sm underline">
          {t("verifyNow")}
        </Link>
      </div>
    );
  }
  const q = typeof sp.q === "string" ? sp.q.slice(0, 120) : "";
  const city = typeof sp.city === "string" ? sp.city.slice(0, 80) : "";
  const page = Math.max(
    1,
    Number(typeof sp.page === "string" ? sp.page : 1) || 1,
  );
  const [result, jobs] = await Promise.all([
    searchTalent(org.id, { query: q, city, page }),
    listOrgPublishedJobs(org.id),
  ]);
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">{t("title")}</h2>
        <p className="text-sm text-muted-foreground">{t("intro")}</p>
      </div>
      <form
        method="get"
        className="flex flex-wrap items-end gap-3"
        role="search"
      >
        <div className="min-w-48 flex-1 space-y-1">
          <Label htmlFor="tq">{t("query")}</Label>
          <Input id="tq" name="q" className="min-h-11" defaultValue={q} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="tc">{t("city")}</Label>
          <Input id="tc" name="city" className="min-h-11" defaultValue={city} />
        </div>
        <Button type="submit" className="min-h-11">
          {t("search")}
        </Button>
      </form>
      {result.rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <>
          <p role="status" className="text-sm text-muted-foreground">
            {t("results", { count: result.total })}
          </p>
          <ul className="space-y-3">
            {result.rows.map((c) => (
              <li
                key={c.user_id}
                className="space-y-2 rounded-xl border bg-card p-4"
              >
                <div>
                  <p className="font-semibold">
                    {c.handle ? (
                      <a
                        className="hover:underline"
                        href={`/${locale}/u/${c.handle}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {c.full_name ?? "—"}
                      </a>
                    ) : (
                      (c.full_name ?? "—")
                    )}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {[c.headline, c.city].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <ul className="flex flex-wrap gap-2">
                  {(
                    c.skills as unknown as {
                      name: { en: string; fr: string };
                      level: number;
                    }[]
                  ).map((s, i) => (
                    <li
                      key={i}
                      className="rounded-full border px-2 py-0.5 text-xs"
                    >
                      {s.name[l]} · L{s.level}
                    </li>
                  ))}
                </ul>
                {jobs.length ? (
                  <TalentInvite
                    candidateId={c.user_id}
                    jobs={jobs}
                    label={t("inviteFor")}
                  />
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {t("noPublishedJobs")}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function TalentInvite({
  candidateId,
  jobs,
  label,
}: {
  candidateId: string;
  jobs: { id: string; title: string }[];
  label: string;
}) {
  // one-click invite for the first published job; the full list is available from each job's pipeline page
  const job = jobs[0];
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted-foreground">
        {label} <strong>{job.title}</strong>
      </span>
      <InviteCandidateButton jobId={job.id} userId={candidateId} />
    </div>
  );
}
