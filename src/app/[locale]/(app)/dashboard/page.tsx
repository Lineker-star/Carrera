import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { Photo } from "@/components/brand/photo";
import { ProgressRing } from "@/components/brand/progress-ring";
import { buttonVariants } from "@/components/ui/button";
import { ShareButtons } from "@/features/passport/share-buttons";
import { publicEnv } from "@/lib/env";
import { JobCard } from "@/features/jobs/job-card";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { requireOnboardedUser } from "@/server/auth/guards";
import { listMyEnrollments } from "@/server/queries/academy";
import {
  countUnreadNotifications,
  listMyApplications,
  searchJobs,
} from "@/server/queries/jobs";
import { getMyCompleteness } from "@/server/queries/onboarding";
import { LocalPulse } from "@/features/network/local-pulse";
import { getPeopleYouMayKnow } from "@/server/queries/network";

/** Time of day in Cameroon, for the greeting. Outside the component so render stays pure. */
function dayPart(): "morning" | "afternoon" | "evening" {
  const h = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "Africa/Douala",
    }).format(new Date()),
  );
  return h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/dashboard">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "dashboard" });
  return { title: t("title"), robots: { index: false } };
}

export default async function DashboardPage({
  params,
}: PageProps<"/[locale]/dashboard">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { user, profile } = await requireOnboardedUser("/dashboard");
  const [
    t,
    format,
    completeness,
    enrollments,
    applications,
    unread,
    jobs,
    people,
  ] = await Promise.all([
    getTranslations("dashboard"),
    getFormatter(),
    getMyCompleteness(),
    listMyEnrollments(user.id),
    listMyApplications(),
    countUnreadNotifications(user.id),
    searchJobs({ sort: "match" }),
    getPeopleYouMayKnow(8).catch(() => []),
  ]);
  const active = applications.filter(
    (a) => !["rejected", "withdrawn", "hired"].includes(a.status),
  );
  const upcoming = applications
    .filter((a) => a.next_interview && new Date(a.next_interview) > new Date())
    .sort(
      (a, b) =>
        new Date(a.next_interview).getTime() -
        new Date(b.next_interview).getTime(),
    )[0];
  const inProgress = enrollments.filter((e) => !e.completed_at).slice(0, 3);
  const name = profile.full_name?.split(" ")[0];
  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <header className="relative isolate overflow-hidden rounded-3xl bg-primary p-5 text-white shadow-soft sm:rounded-[2rem] sm:p-8 lg:p-10">
        <div aria-hidden="true" className="absolute inset-0 -z-10">
          <Photo name="learners" sizes="100vw" />
          <div className="absolute inset-0 bg-gradient-to-r from-navy-900/95 via-navy-800/75 to-teal-700/30" />
          <div className="bg-aurora" />
        </div>
        <h1 className="max-w-2xl text-2xl font-extrabold text-balance md:text-4xl">
          {name ? t(`greeting.${dayPart()}`, { name }) : t("helloAnon")}
        </h1>
        <p className="mt-2 hidden max-w-xl text-white/85 sm:block">
          {t("subtitle")}
        </p>
      </header>

      <section
        aria-label={t("overview")}
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <Link
          href="/settings"
          className="col-span-2 flex items-center gap-3 rounded-2xl border bg-card p-3 hover:bg-muted/50 sm:p-4 lg:col-span-1"
        >
          <ProgressRing
            value={completeness.score}
            label={t("profile")}
            size={56}
          />
          <span>
            <span className="block text-sm text-muted-foreground">
              {t("profile")}
            </span>
            <span className="font-semibold">
              {completeness.missing.length === 0
                ? t("profileDone")
                : t("profileTodo", { count: completeness.missing.length })}
            </span>
          </span>
        </Link>
        <Link
          href="/applications"
          className="rounded-2xl border bg-card p-3 hover:bg-muted/50 sm:p-4"
        >
          <span className="block text-sm text-muted-foreground">
            {t("applications")}
          </span>
          <span className="text-2xl font-bold">{active.length}</span>
          <span className="ms-2 text-sm text-muted-foreground">
            {t("active")}
          </span>
        </Link>
        <Link
          href="/notifications"
          className="rounded-2xl border bg-card p-3 hover:bg-muted/50 sm:p-4"
        >
          <span className="block text-sm text-muted-foreground">
            {t("notifications")}
          </span>
          <span className="text-2xl font-bold">{unread}</span>
          <span className="ms-2 text-sm text-muted-foreground">
            {t("unread")}
          </span>
        </Link>
        <div className="col-span-2 rounded-2xl border bg-card p-3 sm:p-4 lg:col-span-1">
          <span className="block text-sm text-muted-foreground">
            {t("nextInterview")}
          </span>
          {upcoming ? (
            <Link
              href={`/applications/${upcoming.id}`}
              className="font-semibold underline"
            >
              {format.dateTime(new Date(upcoming.next_interview), {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Africa/Douala",
              })}
            </Link>
          ) : (
            <span className="text-muted-foreground">{t("noInterview")}</span>
          )}
        </div>
      </section>

      <LocalPulse city={profile.city} people={people.length} />

      <section aria-labelledby="learn-h" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="learn-h" className="text-lg font-semibold">
            {t("continueLearning")}
          </h2>
          <Link href="/learn" className="text-sm underline">
            {t("browseCourses")}
          </Link>
        </div>
        {inProgress.length === 0 ? (
          <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
            {t("noCourses")}
          </p>
        ) : (
          <ul className="hscroll sm:grid sm:grid-cols-3 sm:overflow-visible">
            {inProgress.map((e) => (
              <li key={e.id} className="w-[78%] shrink-0 snap-start sm:w-auto">
                <Link
                  href={`/learn/${e.courses!.slug}`}
                  className="block rounded-xl border bg-card p-4 hover:bg-muted/50"
                >
                  <span className="block font-semibold">
                    {e.courses!.title}
                  </span>
                  <span className="mt-2 block h-2 overflow-hidden rounded-full bg-muted">
                    <span
                      className="block h-full bg-brand"
                      style={{ width: `${Number(e.progress_pct)}%` }}
                    />
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {t("progress", { pct: Math.round(Number(e.progress_pct)) })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="jobs-h" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="jobs-h" className="text-lg font-semibold">
            {t("jobsForYou")}
          </h2>
          <Link href="/jobs?sort=match" className="text-sm underline">
            {t("allJobs")}
          </Link>
        </div>
        {jobs.rows.length === 0 ? (
          <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
            {t("noJobs")}
          </p>
        ) : (
          <ul className="hscroll md:grid md:grid-cols-2 md:overflow-visible [&>li]:w-[85%] [&>li]:shrink-0 [&>li]:snap-start md:[&>li]:w-auto">
            {jobs.rows.slice(0, 4).map((j) => (
              <JobCard key={j.id} job={j} />
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="invite-h"
        className="space-y-3 rounded-2xl border bg-card p-5"
      >
        <h2 id="invite-h" className="text-lg font-semibold">
          {t("invite.title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("invite.body")}</p>
        <ShareButtons
          url={`${publicEnv().NEXT_PUBLIC_SITE_URL}/${locale}`}
          text={t("invite.text")}
        />
      </section>

      <section
        aria-labelledby="quick-h"
        className="order-first space-y-3 md:order-last"
      >
        <h2
          id="quick-h"
          className="sr-only text-lg font-semibold md:not-sr-only"
        >
          {t("quick")}
        </h2>
        <div className="hscroll md:flex md:flex-wrap md:overflow-visible">
          {(
            [
              ["/assistant", "assistant"],
              ["/passport", "passport"],
              ["/jobs", "jobs"],
              ["/plus", "plus"],
            ] as const
          ).map(([href, key]) => (
            <Link
              key={key}
              href={href}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "min-h-11 shrink-0 snap-start rounded-full",
              )}
            >
              {t(`links.${key}`)}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
