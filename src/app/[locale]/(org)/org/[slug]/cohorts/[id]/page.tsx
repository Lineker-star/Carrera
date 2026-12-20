import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { InviteForm } from "@/features/academy/cohort-forms";
import { publicEnv } from "@/lib/env";
import { requireUser } from "@/server/auth/guards";
import { getCohort } from "@/server/queries/academy";
import { getOrgContext } from "@/server/queries/orgs";

type ProgressRow = {
  user_id: string;
  full_name: string | null;
  progress_pct: number;
  completed_at: string | null;
};

export default async function CohortPage({
  params,
}: PageProps<"/[locale]/org/[slug]/cohorts/[id]">) {
  const { locale, slug, id } = await params;
  setRequestLocale(locale);
  const user = await requireUser(`/org/${slug}/cohorts/${id}`);
  const { org, role } = await getOrgContext(slug, user.id);
  const data = await getCohort(id);
  if (!data || data.cohort.org_id !== org.id) notFound();
  const t = await getTranslations("academy.cohorts");
  const rows = data.progress as unknown as ProgressRow[];
  const canManage = role === "owner" || role === "admin";
  const done = rows.filter((r) => r.completed_at).length;
  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-xl font-semibold">{data.cohort.name}</h2>
        <p className="text-sm text-muted-foreground">
          {data.cohort.courses?.title}
        </p>
        <p className="mt-1 text-sm">
          {t("summary", { total: rows.length, done })}
        </p>
      </header>
      <section aria-labelledby="learners" className="space-y-2">
        <h3 id="learners" className="font-semibold">
          {t("learners")}
        </h3>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noLearners")}</p>
        ) : (
          <ul className="divide-y rounded-xl border bg-card">
            {rows.map((r) => (
              <li
                key={r.user_id}
                className="flex items-center gap-3 p-3 text-sm"
              >
                <span className="flex-1 font-medium">{r.full_name ?? "—"}</span>
                <span className="tabular-nums">
                  {Math.round(Number(r.progress_pct))}%
                </span>
                {r.completed_at ? (
                  <span className="text-xs font-medium text-brand-text">
                    {t("completed")}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
      {canManage ? (
        <section aria-labelledby="invites" className="space-y-3">
          <h3 id="invites" className="font-semibold">
            {t("invites")}
          </h3>
          <InviteForm
            cohortId={id}
            siteUrl={publicEnv().NEXT_PUBLIC_SITE_URL}
          />
          {data.invites.length ? (
            <ul className="space-y-1 text-sm text-muted-foreground">
              {data.invites.map((i) => (
                <li key={i.id}>
                  {i.email ?? i.phone} —{" "}
                  {i.accepted_at ? t("accepted") : t("pending")}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
