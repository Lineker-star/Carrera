import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Search,
  Share2,
} from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { StandaloneRedirect } from "@/features/app/standalone-redirect";
import { CourseCardView } from "@/features/academy/course-card";
import { JobCard } from "@/features/jobs/job-card";
import { PartnerCourses } from "@/features/partners/partner-courses";
import { PartnerJobs } from "@/features/partners/partner-jobs";
import { PartnerServices } from "@/features/partners/partner-services";
import { Link } from "@/i18n/navigation";
import { publicEnv } from "@/lib/env";
import { cn } from "@/lib/utils";
import { searchCourses } from "@/server/queries/academy";
import {
  listPublicCompanies,
  searchPublicJobs,
} from "@/server/queries/companies";

const CITIES = [
  "Douala",
  "Yaoundé",
  "Bafoussam",
  "Garoua",
  "Bamenda",
  "Buea",
  "Limbe",
  "Kribi",
  "Maroua",
  "Bertoua",
  "Ngaoundéré",
  "Ebolowa",
] as const;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/discover">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "discover" });
  return {
    title: t("metaTitle"),
    description: t("subtitle"),
    alternates: { canonical: `/${locale}/discover` },
  };
}

function SectionHead({
  id,
  title,
  href,
  all,
}: {
  id: string;
  title: string;
  href: string;
  all: string;
}) {
  return (
    <div className="flex items-end justify-between gap-3">
      <h2 id={id} className="text-lg font-bold sm:text-2xl">
        {title}
      </h2>
      <Link
        href={href}
        className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-text"
      >
        {all}
        <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
      </Link>
    </div>
  );
}

/**
 * Guest home for phones and the installed app: the community at a glance (jobs, courses, employers)
 * with no login wall. Signing in is only requested when a visitor applies, enrols or saves.
 */
export default async function DiscoverPage({
  params,
}: PageProps<"/[locale]/discover">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, jobs, courses, companies] = await Promise.all([
    getTranslations("discover"),
    searchPublicJobs(undefined, 1).catch(() => null),
    searchCourses({ sort: "popular" }).catch(() => null),
    listPublicCompanies().catch(() => []),
  ]);
  const jobRows = jobs?.rows.slice(0, 8) ?? [];
  const courseRows = courses?.courses.slice(0, 6) ?? [];
  const employers = companies.slice(0, 12);
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-5 sm:py-10">
      <StandaloneRedirect guests={false} />
      <section className="relative isolate overflow-hidden rounded-3xl bg-primary p-5 text-primary-foreground shadow-soft sm:p-8 dark:bg-surface dark:text-foreground">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-br from-navy-800 via-navy-700 to-teal-800 dark:from-navy-900 dark:via-navy-800 dark:to-navy-900"
        />
        <div aria-hidden="true" className="bg-aurora" />
        <h1 className="text-2xl leading-tight font-extrabold text-balance sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-2 text-sm opacity-90 sm:text-base">{t("subtitle")}</p>
        <form
          action={`/${locale}/openings`}
          method="get"
          role="search"
          className="mt-4 flex gap-2"
        >
          <label htmlFor="d-q" className="sr-only">
            {t("search")}
          </label>
          <input
            id="d-q"
            name="q"
            type="search"
            placeholder={t("placeholder")}
            className="h-12 min-w-0 flex-1 rounded-full border-0 bg-background px-4 text-base text-foreground shadow-inner"
          />
          <button
            type="submit"
            aria-label={t("search")}
            className="grid size-12 shrink-0 place-items-center rounded-full bg-highlight text-highlight-foreground"
          >
            <Search className="size-5" aria-hidden="true" />
          </button>
        </form>
      </section>

      <section aria-labelledby="cities-h" className="reveal space-y-3">
        <h2 id="cities-h" className="text-lg font-bold sm:text-2xl">
          {t("cities")}
        </h2>
        <ul className="hscroll">
          {CITIES.map((c) => (
            <li key={c} className="shrink-0 snap-start">
              <Link
                href={{ pathname: "/openings", query: { city: c } }}
                className="inline-flex min-h-11 items-center rounded-full border bg-card px-4 text-sm font-semibold active:bg-muted"
              >
                {c}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="fresh-h" className="reveal space-y-3">
        <SectionHead
          id="fresh-h"
          title={t("fresh")}
          href="/openings"
          all={t("all")}
        />
        {jobRows.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
            {t("noJobs")}
          </p>
        ) : (
          <ul className="hscroll md:grid md:grid-cols-2 md:overflow-visible [&>li]:w-[86%] [&>li]:shrink-0 [&>li]:snap-start md:[&>li]:w-auto">
            {jobRows.map((j) => (
              <JobCard key={j.id} job={j} />
            ))}
          </ul>
        )}
      </section>

      {courseRows.length > 0 ? (
        <section aria-labelledby="learn-h" className="reveal space-y-3">
          <SectionHead
            id="learn-h"
            title={t("learn")}
            href="/courses"
            all={t("all")}
          />
          <ul className="hscroll md:grid md:grid-cols-3 md:overflow-visible [&>li]:w-[78%] [&>li]:shrink-0 [&>li]:snap-start md:[&>li]:w-auto">
            {courseRows.map((c) => (
              <CourseCardView key={c.id} course={c} />
            ))}
          </ul>
        </section>
      ) : null}

      {employers.length > 0 ? (
        <section aria-labelledby="emp-h" className="reveal space-y-3">
          <SectionHead
            id="emp-h"
            title={t("employers")}
            href="/companies"
            all={t("all")}
          />
          <ul className="hscroll">
            {employers.map((o) => (
              <li key={o.slug} className="w-40 shrink-0 snap-start">
                <Link
                  href={`/company/${o.slug}`}
                  className="flex h-full flex-col gap-2 rounded-2xl border bg-card p-3 active:bg-muted"
                >
                  <span className="grid size-10 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                    <Building2 className="size-5" aria-hidden="true" />
                  </span>
                  <span className="line-clamp-2 text-sm font-semibold">
                    {o.name}
                  </span>
                  <span className="mt-auto flex items-center gap-1 text-xs text-muted-foreground">
                    <BadgeCheck
                      className="size-3.5 text-brand-text"
                      aria-hidden="true"
                    />
                    {o.city ?? t("verified")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="reveal space-y-6">
        <PartnerJobs />
        <PartnerCourses />
        <PartnerServices />
      </div>

      <section
        aria-labelledby="hire-h"
        className="reveal flex flex-wrap items-center justify-between gap-3 rounded-3xl border bg-wash p-5"
      >
        <div className="min-w-0 flex-1 basis-56">
          <h2 id="hire-h" className="text-lg font-bold">
            {t("hireTitle")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("hireBody")}</p>
        </div>
        <Link
          href="/org/new"
          className={cn(buttonVariants(), "min-h-11 shrink-0")}
        >
          {t("hireCta")}
        </Link>
      </section>

      <section
        aria-labelledby="join-h"
        className="reveal space-y-4 rounded-3xl border bg-card p-5 shadow-soft"
      >
        <h2 id="join-h" className="text-lg font-bold sm:text-2xl">
          {t("joinTitle")}
        </h2>
        <ul className="space-y-2 text-sm">
          {(["join1", "join2", "join3"] as const).map((k) => (
            <li key={k} className="flex gap-2">
              <BadgeCheck
                className="mt-0.5 size-5 shrink-0 text-brand-text"
                aria-hidden="true"
              />
              {t(k)}
            </li>
          ))}
        </ul>
        <Link
          href="/sign-in"
          className={cn(
            buttonVariants({ size: "lg" }),
            "h-12 w-full gap-2 bg-highlight text-base text-highlight-foreground hover:bg-highlight/90 sm:w-auto",
          )}
        >
          {t("join")}
          <ArrowRight className="size-5 rtl:rotate-180" aria-hidden="true" />
        </Link>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${t("inviteText")} ${publicEnv().NEXT_PUBLIC_SITE_URL}/${locale}/discover`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "h-12 w-full gap-2 sm:ms-2 sm:w-auto",
          )}
        >
          <Share2 className="size-5" aria-hidden="true" />
          {t("invite")}
        </a>
      </section>
    </div>
  );
}
