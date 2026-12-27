import { ArrowUpRight, Briefcase, GraduationCap, Store } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import {
  CourseActions,
  ListingActions,
  PartnerCourseForm,
  PartnerJobForm,
  SyncNowButton,
} from "@/features/admin/partner-forms";
import { attributeUrl, partnerUrl } from "@/lib/partners";
import { requirePlatformRole } from "@/server/auth/guards";
import {
  adminListings,
  adminPartnerCourses,
  getPartnerStats,
} from "@/server/queries/partner-listings";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/partners">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.partners" });
  return { title: t("title"), robots: { index: false } };
}

export default async function AdminPartnersPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/partners">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin"]);
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.slice(0, 60);
  const [t, tj, format, stats, jobs, services, courses] = await Promise.all([
    getTranslations("admin.partners"),
    getTranslations("jobs.types"),
    getFormatter(),
    getPartnerStats(),
    adminListings("job"),
    adminListings("service", 60),
    adminPartnerCourses(q),
  ]);
  const when = (d: string | null | undefined) =>
    d ? format.relativeTime(new Date(d)) : t("never");
  const tiles = [
    {
      key: "tileCourses",
      value: stats?.courses ?? 0,
      sub: t("lastSync", { when: when(stats?.courses_synced_at) }),
      icon: GraduationCap,
    },
    {
      key: "tileServices",
      value: stats?.services ?? 0,
      sub: t("lastSync", { when: when(stats?.services_synced_at) }),
      icon: Store,
    },
    {
      key: "tileJobs",
      value: stats?.jobs ?? 0,
      sub: t("expired", { count: stats?.jobs_expired ?? 0 }),
      icon: Briefcase,
    },
  ] as const;
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{t("title")}</h1>
          <p className="mt-1 max-w-2xl text-muted-foreground">
            {t("subtitle")}
          </p>
        </div>
        <SyncNowButton />
      </div>

      <ul className="grid gap-3 sm:grid-cols-3">
        {tiles.map(({ key, value, sub, icon: Icon }) => (
          <li key={key} className="rounded-2xl border bg-card p-4">
            <Icon className="size-5 text-primary" aria-hidden="true" />
            <span className="mt-2 block text-3xl font-bold tabular-nums">
              {format.number(value)}
            </span>
            <span className="block text-sm font-medium">{t(key)}</span>
            <span className="block text-xs text-muted-foreground">{sub}</span>
          </li>
        ))}
      </ul>

      <section aria-labelledby="pj-h" className="space-y-4">
        <div>
          <h2 id="pj-h" className="text-xl font-bold">
            {t("jobsHeading")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("jobsHelp")}</p>
        </div>
        <PartnerJobForm />
        {jobs.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title={t("noJobsTitle")}
            description={t("noJobsBody")}
          />
        ) : (
          <ul className="space-y-3">
            {jobs.map((j) => {
              const expired =
                j.closes_on &&
                new Date(j.closes_on) < new Date(new Date().toDateString());
              return (
                <li
                  key={j.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4"
                >
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="font-semibold">{j.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {j.employer} · {j.city}
                      {j.job_type ? ` · ${tj(j.job_type as "full_time")}` : ""}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={
                          j.active && !expired
                            ? "rounded-full bg-success/15 px-2 py-0.5 font-medium text-success"
                            : "rounded-full bg-muted px-2 py-0.5 font-medium text-muted-foreground"
                        }
                      >
                        {expired
                          ? t("statusExpired")
                          : j.active
                            ? t("statusLive")
                            : t("statusHidden")}
                      </span>
                      {j.closes_on ? (
                        <span className="text-muted-foreground">
                          {t("closes", {
                            date: format.dateTime(new Date(j.closes_on), {
                              dateStyle: "medium",
                            }),
                          })}
                        </span>
                      ) : null}
                      <a
                        href={attributeUrl("onevillage", j.url, "admin_check")}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex items-center gap-1 text-primary underline"
                      >
                        {t("openLink")}
                        <ArrowUpRight className="size-3" aria-hidden="true" />
                      </a>
                    </p>
                  </div>
                  <ListingActions
                    id={j.id}
                    active={j.active}
                    manual={j.source === "admin"}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="pc-h" className="space-y-4">
        <div>
          <h2 id="pc-h" className="text-xl font-bold">
            {t("coursesHeading")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("coursesHelp")}</p>
        </div>
        <PartnerCourseForm />
        <form method="get" role="search" className="flex gap-2">
          <label htmlFor="pcq" className="sr-only">
            {t("searchCourses")}
          </label>
          <input
            id="pcq"
            name="q"
            type="search"
            defaultValue={q}
            placeholder={t("searchCourses")}
            className="min-h-11 flex-1 rounded-lg border bg-background px-3 text-sm"
          />
          <button className="min-h-11 rounded-lg border px-4 text-sm font-medium">
            {t("search")}
          </button>
        </form>
        {courses.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title={t("noCoursesTitle")}
            description={t("noCoursesBody")}
          />
        ) : (
          <ul className="space-y-2">
            {courses.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-3"
              >
                <div className="min-w-0 flex-1 basis-60">
                  <a
                    href={partnerUrl(
                      "acadexxa",
                      `/courses/${c.slug}`,
                      "admin_check",
                    )}
                    target="_blank"
                    rel="noopener"
                    className="font-medium hover:underline"
                  >
                    {c.title}
                  </a>
                  <p className="text-xs text-muted-foreground">
                    {[
                      c.domain,
                      c.level,
                      c.source === "admin" ? t("manual") : t("synced"),
                      c.hidden
                        ? t("statusHidden")
                        : !c.active
                          ? t("statusRetired")
                          : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <CourseActions id={c.id} hidden={c.hidden} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="ps-h" className="space-y-4">
        <div>
          <h2 id="ps-h" className="text-xl font-bold">
            {t("servicesHeading")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("servicesHelp")}</p>
        </div>
        {services.length === 0 ? (
          <EmptyState
            icon={Store}
            title={t("noServicesTitle")}
            description={t("noServicesBody")}
          />
        ) : (
          <ul className="space-y-2">
            {services.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-3"
              >
                <div className="min-w-0 flex-1 basis-60">
                  <a
                    href={attributeUrl("onevillage", s.url, "admin_check")}
                    target="_blank"
                    rel="noopener"
                    className="font-medium hover:underline"
                  >
                    {s.title}
                  </a>
                  <p className="text-xs text-muted-foreground">
                    {[s.city, s.active ? t("statusLive") : t("statusHidden")]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <ListingActions id={s.id} active={s.active} manual={false} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
