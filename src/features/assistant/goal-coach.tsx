import {
  Briefcase,
  GraduationCap,
  HandCoins,
  Rocket,
  Users,
  type LucideIcon,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { CourseCardView } from "@/features/academy/course-card";
import { JobCard } from "@/features/jobs/job-card";
import { PartnerCourses } from "@/features/partners/partner-courses";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { searchCourses } from "@/server/queries/academy";
import { searchJobs } from "@/server/queries/jobs";
import { getMyCompleteness } from "@/server/queries/onboarding";

export const GOALS = ["job", "learn", "network", "business", "gigs"] as const;
export type Goal = (typeof GOALS)[number];
const ICONS: Record<Goal, LucideIcon> = {
  job: Briefcase,
  learn: GraduationCap,
  network: Users,
  business: Rocket,
  gigs: HandCoins,
};
const LINKS: Record<Exclude<Goal, "job" | "learn">, [string, string][]> = {
  network: [
    ["/network/people", "people"],
    ["/network/mentors", "mentors"],
    ["/network/groups", "groups"],
    ["/network/events", "events"],
  ],
  business: [
    ["/hub/startups", "startups"],
    ["/hub/cofounders", "cofounders"],
    ["/hub/resources", "resources"],
    ["/hub/funding", "funding"],
  ],
  gigs: [
    ["/gigs", "browse"],
    ["/gigs/mine", "mine"],
  ],
};

/** Rule-based career guide: pick what you want, get real jobs, courses and next steps. No AI key needed. */
export async function GoalCoach({ goal, q }: { goal?: Goal; q?: string }) {
  const [t, completeness] = await Promise.all([
    getTranslations("assistant.guide"),
    getMyCompleteness(),
  ]);
  const [jobs, courses] = await Promise.all([
    goal === "job"
      ? searchJobs({ q, sort: q ? "relevance" : "match" })
      : Promise.resolve(null),
    goal === "learn"
      ? searchCourses({ q, sort: q ? undefined : "popular" })
      : Promise.resolve(null),
  ]);
  return (
    <section
      aria-labelledby="guide-h"
      className="space-y-4 rounded-3xl border bg-surface bg-wash p-5 shadow-soft md:p-6"
    >
      <div>
        <h2 id="guide-h" className="text-xl font-bold">
          {t("title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>
      <nav aria-label={t("goals")} className="flex flex-wrap gap-2">
        {GOALS.map((g) => {
          const Icon = ICONS[g];
          const on = goal === g;
          return (
            <Link
              key={g}
              href={`/assistant?goal=${g}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              aria-current={on ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium",
                on
                  ? "border-brand bg-brand/10 text-brand-text"
                  : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {t(`goal.${g}`)}
            </Link>
          );
        })}
      </nav>

      {goal === "job" || goal === "learn" ? (
        <form method="get" role="search" className="flex gap-2">
          <input type="hidden" name="goal" value={goal} />
          <label htmlFor="guide-q" className="sr-only">
            {t("queryLabel")}
          </label>
          <input
            id="guide-q"
            name="q"
            defaultValue={q}
            maxLength={80}
            placeholder={t(`placeholder.${goal}`)}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-base"
          />
          <button type="submit" className={cn(buttonVariants(), "min-h-11")}>
            {t("search")}
          </button>
        </form>
      ) : null}

      {goal === "job" && jobs ? (
        jobs.rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noJobs")}</p>
        ) : (
          <div className="space-y-3">
            <ul className="grid gap-3 lg:grid-cols-2">
              {jobs.rows.slice(0, 4).map((j) => (
                <JobCard key={j.id} job={j} />
              ))}
            </ul>
            <Link
              href={`/jobs${q ? `?q=${encodeURIComponent(q)}` : ""}`}
              className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
            >
              {t("allJobs", { count: jobs.total })}
            </Link>
          </div>
        )
      ) : null}

      {goal === "learn" && courses ? (
        <div className="space-y-4">
          {courses.courses.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noCourses")}</p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {courses.courses.slice(0, 4).map((c) => (
                <CourseCardView key={c.id} course={c} />
              ))}
            </ul>
          )}
          <PartnerCourses q={q} />
        </div>
      ) : null}

      {goal && goal !== "job" && goal !== "learn" ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {LINKS[goal].map(([href, key]) => (
            <li key={key}>
              <Link
                href={href}
                className="block min-h-11 rounded-xl border bg-card p-3 text-sm hover:bg-muted"
              >
                <span className="block font-medium">
                  {t(`next.${goal}.${key}.title`)}
                </span>
                <span className="text-muted-foreground">
                  {t(`next.${goal}.${key}.body`)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {!goal ? (
        <p className="text-sm text-muted-foreground">{t("pick")}</p>
      ) : null}

      <p className="border-t pt-3 text-sm text-muted-foreground">
        {completeness.missing.length === 0
          ? t("profileDone")
          : t("profileTodo", { count: completeness.missing.length })}{" "}
        <Link
          href="/passport"
          className="font-medium text-brand-text underline"
        >
          {t("openPassport")}
        </Link>
      </p>
    </section>
  );
}
