import { PartnerBanner } from "@/features/partners/partner-banner";
import { PartnerJobs } from "@/features/partners/partner-jobs";
import { Search, X } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { JobCard } from "@/features/jobs/job-card";
import { JobFilterFields } from "@/features/jobs/filter-fields";
import { JobFilterSheet } from "@/features/jobs/filter-sheet";
import { CreateAlertForm } from "@/features/jobs/job-actions";
import {
  JOB_SORTS,
  activeFilters,
  jobSearchHref,
  parseJobSearch,
  toRpcFilters,
  type ActiveFilter,
  type EXPERIENCE_LEVELS,
  type JOB_TYPES,
  type WORKPLACES,
} from "@/features/jobs/schemas";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { requireOnboardedUser } from "@/server/auth/guards";
import { searchJobs } from "@/server/queries/jobs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/jobs">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "jobs.search" });
  return { title: t("title") };
}

const selectCls =
  "h-11 w-full rounded-md border border-input bg-background px-2 text-sm";

export default async function JobsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/jobs">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/jobs");
  const sp = parseJobSearch(await searchParams);
  const [t, tj, result] = await Promise.all([
    getTranslations("jobs.search"),
    getTranslations("jobs"),
    searchJobs(sp),
  ]);
  const qs = (page: number) => jobSearchHref({ ...sp, page });
  const filters = activeFilters(sp);
  const chip = (f: ActiveFilter): string => {
    switch (f.kind) {
      case "types":
        return tj(`types.${f.value as (typeof JOB_TYPES)[number]}`);
      case "workplaces":
        return tj(`workplaces.${f.value as (typeof WORKPLACES)[number]}`);
      case "experience":
        return tj(
          `experience.${f.value as (typeof EXPERIENCE_LEVELS)[number]}`,
        );
      case "salary_min":
        return t("chipSalary", { amount: Number(f.value) });
      case "posted_days":
        return t(
          f.value === "1" ? "last24h" : f.value === "7" ? "last7d" : "last30d",
        );
      case "verified_only":
        return t("verifiedOnly");
      default:
        return f.value;
    }
  };
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <nav
          aria-label={tj("sections")}
          className="hscroll w-full text-sm sm:w-auto sm:overflow-visible"
        >
          <Link
            href="/jobs/saved"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "min-h-11 shrink-0 snap-start rounded-full",
            )}
          >
            {tj("savedTitle")}
          </Link>
          <Link
            href="/jobs/alerts"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "min-h-11 shrink-0 snap-start rounded-full",
            )}
          >
            {tj("alerts.title")}
          </Link>
          <Link
            href="/applications"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "min-h-11 shrink-0 snap-start rounded-full",
            )}
          >
            {tj("applications.title")}
          </Link>
        </nav>
      </header>
      <form
        key={qs(1)}
        method="get"
        className="rounded-xl border bg-card p-3 lg:space-y-4 lg:p-4"
        role="search"
      >
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <Label htmlFor="q" className="sr-only">
              {t("keywords")}
            </Label>
            <Input
              id="q"
              name="q"
              type="search"
              className="min-h-11"
              placeholder={t("placeholder")}
              defaultValue={sp.q}
            />
          </div>
          <Button type="submit" className="min-h-11 max-sm:min-w-11">
            <Search aria-hidden="true" />
            <span className="max-sm:sr-only">{t("search")}</span>
          </Button>
        </div>
        {/* Phones: the same fields are in the bottom sheet; hidden here, they keep the filters on a new keyword. */}
        <details className="max-lg:hidden" open={filters.length > 0}>
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">
            {t("filters")}
          </summary>
          <JobFilterFields idPrefix="d" sp={sp} />
        </details>
        <div className="flex flex-wrap items-end gap-3 max-lg:hidden">
          <div className="space-y-1">
            <Label htmlFor="sort">{t("sort")}</Label>
            <select
              id="sort"
              name="sort"
              className={selectCls}
              defaultValue={sp.sort ?? ""}
            >
              <option value="">{t("sortDefault")}</option>
              {JOB_SORTS.map((x) => (
                <option key={x} value={x}>
                  {t(`sorts.${x}`)}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" variant="outline" className="min-h-11">
            {t("apply")}
          </Button>
          <Link
            href="/jobs"
            className="min-h-11 content-center text-sm underline"
          >
            {t("reset")}
          </Link>
        </div>
      </form>
      <div className="hscroll items-center text-sm lg:flex-wrap lg:overflow-visible">
        <JobFilterSheet
          count={filters.length}
          resetHref={jobSearchHref({ q: sp.q })}
        >
          {sp.q ? <input type="hidden" name="q" value={sp.q} /> : null}
          <JobFilterFields idPrefix="m" sp={sp} withSort />
        </JobFilterSheet>
        {filters.map((f) => (
          <Link
            key={`${f.kind}-${f.value}`}
            href={f.without}
            aria-label={t("removeFilter", { name: chip(f) })}
            className={cn(
              buttonVariants({ variant: "secondary", size: "sm" }),
              "min-h-11 shrink-0 snap-start rounded-full",
            )}
          >
            {chip(f)}
            <X aria-hidden="true" />
          </Link>
        ))}
      </div>
      <p role="status" className="text-sm text-muted-foreground">
        {t("results", { count: result.total })}
      </p>
      {result.rows.length === 0 ? (
        <EmptyState
          icon={Search}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {result.rows.map((j) => (
            <JobCard key={j.id} job={j} />
          ))}
        </ul>
      )}
      {result.pages > 1 ? (
        <nav
          aria-label={t("pagination")}
          className="flex items-center justify-between"
        >
          {result.page > 1 ? (
            <Link
              href={qs(result.page - 1)}
              className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
            >
              {t("prev")}
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted-foreground">
            {t("page", { page: result.page, pages: result.pages })}
          </span>
          {result.page < result.pages ? (
            <Link
              href={qs(result.page + 1)}
              className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
            >
              {t("next")}
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
      <section aria-labelledby="alert" className="space-y-2">
        <h2 id="alert" className="sr-only">
          {tj("alerts.title")}
        </h2>
        <CreateAlertForm query={sp.q ?? ""} filters={toRpcFilters(sp)} />
      </section>
      <PartnerJobs />
      <PartnerBanner variant="jobs" />
    </div>
  );
}
