import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { CreateCohortForm } from "@/features/academy/cohort-forms";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/server/auth/guards";
import { listCohorts, listPublishedCourses } from "@/server/queries/academy";
import { getOrgContext } from "@/server/queries/orgs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/org/[slug]/cohorts">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "academy.cohorts" });
  return { title: t("title") };
}

export default async function OrgCohortsPage({
  params,
}: PageProps<"/[locale]/org/[slug]/cohorts">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const user = await requireUser(`/org/${slug}/cohorts`);
  const { org, role } = await getOrgContext(slug, user.id);
  const canManage = role === "owner" || role === "admin";
  const [t, format, cohorts, courses] = await Promise.all([
    getTranslations("academy.cohorts"),
    getFormatter(),
    listCohorts(org.id),
    canManage ? listPublishedCourses() : Promise.resolve([]),
  ]);
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">{t("title")}</h2>
      {cohorts.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="space-y-2">
          {cohorts.map((c) => (
            <li key={c.id} className="rounded-xl border bg-card p-4">
              <Link
                href={`/org/${slug}/cohorts/${c.id}`}
                className="font-semibold hover:underline"
              >
                {c.name}
              </Link>
              <p className="text-sm text-muted-foreground">
                {c.courses?.title}
                {c.starts_on
                  ? ` · ${format.dateTime(new Date(c.starts_on), { dateStyle: "medium" })}`
                  : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
      {canManage ? (
        <section aria-labelledby="new-cohort" className="space-y-3">
          <h3 id="new-cohort" className="font-semibold">
            {t("new")}
          </h3>
          <CreateCohortForm orgId={org.id} courses={courses} />
        </section>
      ) : null}
    </div>
  );
}
