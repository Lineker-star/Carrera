import { Building2 } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { OrgLogo } from "@/components/brand/org-logo";
import { EmptyState } from "@/components/brand/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { listPublicCompanies } from "@/server/queries/companies";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/companies">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "companies" });
  return {
    title: t("title"),
    description: t("subtitle"),
    alternates: { canonical: `/${locale}/companies` },
  };
}

export default async function CompaniesPage({
  params,
  searchParams,
}: PageProps<"/[locale]/companies">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim().slice(0, 80);
  const [t, orgs] = await Promise.all([
    getTranslations("companies"),
    listPublicCompanies(q || undefined),
  ]);
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 md:py-12">
      <div>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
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
      {orgs.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={t("empty")}
          description={t("emptyHint")}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {orgs.map((o) => (
            <li key={o.slug}>
              <Link
                href={`/company/${o.slug}`}
                className="flex h-full items-center gap-3 rounded-xl border bg-card p-4 transition hover:shadow-soft focus-visible:ring-2"
              >
                <OrgLogo path={o.logo_path} />
                <span className="min-w-0">
                  <span className="block font-semibold">{o.name}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {[o.industry, o.city].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
