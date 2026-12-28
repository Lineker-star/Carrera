import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Briefcase } from "lucide-react";
import { EmptyState } from "@/components/brand/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { JobCard } from "@/features/jobs/job-card";
import { PartnerJobs } from "@/features/partners/partner-jobs";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { searchPublicJobs } from "@/server/queries/companies";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/openings">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "openings" });
  return {
    title: t("title"),
    description: t("subtitle"),
    alternates: { canonical: `/${locale}/openings` },
  };
}

export default async function OpeningsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/openings">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim().slice(0, 120);
  const cityRaw = (Array.isArray(sp.city) ? sp.city[0] : sp.city)?.trim();
  const city = cityRaw && cityRaw.length <= 60 ? cityRaw : undefined;
  const page = Math.max(
    1,
    Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1,
  );
  const [t, { rows, total, pageSize }] = await Promise.all([
    getTranslations("openings"),
    searchPublicJobs(q || undefined, page, city),
  ]);
  const href = (p: number) =>
    `/openings?${new URLSearchParams({ ...(q ? { q } : {}), ...(city ? { city } : {}), ...(p > 1 ? { page: String(p) } : {}) }).toString()}`;
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 md:py-12">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">
          {city ? t("inCity", { city }) : t("title")}
        </h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </div>
      <form method="get" role="search" className="flex gap-2">
        <label htmlFor="q" className="sr-only">
          {t("search")}
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder={t("placeholder")}
          className="h-11 w-full rounded-md border border-input bg-background px-3 text-base"
        />
        <button type="submit" className={cn(buttonVariants(), "min-h-11")}>
          {t("searchCta")}
        </button>
      </form>
      {rows.length === 0 && !q && !city ? (
        <EmptyState
          icon={Briefcase}
          title={t("firstTitle")}
          description={t("firstBody")}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link
                href="/org/new"
                className={cn(buttonVariants(), "min-h-11")}
              >
                {t("firstEmployer")}
              </Link>
              <Link
                href="/courses"
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "min-h-11",
                )}
              >
                {t("firstLearn")}
              </Link>
            </div>
          }
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title={t("empty")}
          description={t("emptyHint")}
        />
      ) : (
        <ul className="space-y-3">
          {rows.map((j) => (
            <JobCard key={j.id} job={j} />
          ))}
        </ul>
      )}
      <nav
        className="flex items-center justify-between"
        aria-label={t("pages")}
      >
        {page > 1 ? (
          <Link
            href={href(page - 1)}
            className={buttonVariants({ variant: "outline" })}
          >
            {t("prev")}
          </Link>
        ) : (
          <span />
        )}
        {page * pageSize < total ? (
          <Link
            href={href(page + 1)}
            className={buttonVariants({ variant: "outline" })}
          >
            {t("next")}
          </Link>
        ) : null}
      </nav>
      <PartnerJobs city={city} q={q || undefined} />
      <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
        {t("cta")}{" "}
        <Link href="/sign-in" className="font-medium text-brand-text underline">
          {t("ctaLink")}
        </Link>
      </p>
    </div>
  );
}
