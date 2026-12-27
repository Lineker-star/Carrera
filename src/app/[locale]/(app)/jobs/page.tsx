import { PartnerBanner } from "@/features/partners/partner-banner";
import { PartnerJobs } from "@/features/partners/partner-jobs";
import { Search } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { JobCard } from "@/features/jobs/job-card";
import { CreateAlertForm } from "@/features/jobs/job-actions";
import {
  EXPERIENCE_LEVELS,
  JOB_SORTS,
  JOB_TYPES,
  WORKPLACES,
  parseJobSearch,
  toRpcFilters,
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
  const qs = (page: number) => {
    const u = new URLSearchParams();
    if (sp.q) u.set("q", sp.q);
    sp.types?.forEach((x) => u.append("types", x));
    sp.workplaces?.forEach((x) => u.append("workplaces", x));
    for (const k of [
      "city",
      "region",
      "experience",
      "salary_min",
      "posted_days",
      "sort",
    ] as const)
      if (sp[k]) u.set(k, String(sp[k]));
    if (sp.verified_only) u.set("verified_only", "1");
    if (page > 1) u.set("page", String(page));
    const s = u.toString();
    return s ? `/jobs?${s}` : "/jobs";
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
        method="get"
        className="space-y-4 rounded-xl border bg-card p-4"
        role="search"
      >
        <div className="flex flex-wrap gap-2">
          <div className="min-w-48 flex-1">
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
          <Button type="submit" className="min-h-11">
            <Search aria-hidden="true" />
            {t("search")}
          </Button>
        </div>
        <details
          className="group"
          open={Boolean(
            sp.types ||
            sp.workplaces ||
            sp.city ||
            sp.experience ||
            sp.salary_min ||
            sp.verified_only ||
            sp.posted_days,
          )}
        >
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">
            {t("filters")}
          </summary>
          <div className="grid gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-3">
            <fieldset className="space-y-1">
              <legend className="text-sm font-medium">{t("type")}</legend>
              {JOB_TYPES.map((x) => (
                <label
                  key={x}
                  className="flex min-h-9 items-center gap-2 text-sm"
                >
                  <input
                    type="checkbox"
                    name="types"
                    value={x}
                    defaultChecked={sp.types?.includes(x)}
                    className="size-4"
                  />
                  {tj(`types.${x}`)}
                </label>
              ))}
            </fieldset>
            <fieldset className="space-y-1">
              <legend className="text-sm font-medium">{t("workplace")}</legend>
              {WORKPLACES.map((x) => (
                <label
                  key={x}
                  className="flex min-h-9 items-center gap-2 text-sm"
                >
                  <input
                    type="checkbox"
                    name="workplaces"
                    value={x}
                    defaultChecked={sp.workplaces?.includes(x)}
                    className="size-4"
                  />
                  {tj(`workplaces.${x}`)}
                </label>
              ))}
              <label className="mt-2 flex min-h-9 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="verified_only"
                  value="1"
                  defaultChecked={sp.verified_only}
                  className="size-4"
                />
                {t("verifiedOnly")}
              </label>
            </fieldset>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="city">{t("city")}</Label>
                <Input
                  id="city"
                  name="city"
                  className="min-h-11"
                  defaultValue={sp.city}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="experience">{t("experience")}</Label>
                <select
                  id="experience"
                  name="experience"
                  className={selectCls}
                  defaultValue={sp.experience ?? ""}
                >
                  <option value="">{t("any")}</option>
                  {EXPERIENCE_LEVELS.map((x) => (
                    <option key={x} value={x}>
                      {tj(`experience.${x}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="salary_min">{t("salaryMin")}</Label>
                <Input
                  id="salary_min"
                  name="salary_min"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  className="min-h-11"
                  defaultValue={sp.salary_min}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="posted_days">{t("posted")}</Label>
                <select
                  id="posted_days"
                  name="posted_days"
                  className={selectCls}
                  defaultValue={sp.posted_days ?? ""}
                >
                  <option value="">{t("any")}</option>
                  <option value="1">{t("last24h")}</option>
                  <option value="7">{t("last7d")}</option>
                  <option value="30">{t("last30d")}</option>
                </select>
              </div>
            </div>
          </div>
        </details>
        <div className="flex flex-wrap items-end gap-3">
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
