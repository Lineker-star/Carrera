import { BadgeCheck, Globe, MapPin } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { OrgLogo } from "@/components/brand/org-logo";
import { orgLogoUrl } from "@/lib/org-logo";
import { ClientMessages } from "@/i18n/client-messages-provider";
import { JobCard } from "@/features/jobs/job-card";
import { ShareButtons } from "@/features/passport/share-buttons";
import { Link } from "@/i18n/navigation";
import { publicEnv } from "@/lib/env";
import { getPublicCompany } from "@/server/queries/companies";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/company/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicCompany(slug);
  if (!data) return { title: "Carreraa", robots: { index: false } };
  return {
    title: data.org.name,
    description: data.org.description?.slice(0, 160) ?? undefined,
  };
}

export default async function CompanyPage({
  params,
}: PageProps<"/[locale]/company/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const [data, t] = await Promise.all([
    getPublicCompany(slug),
    getTranslations("company"),
  ]);
  if (!data) notFound();
  const { org, jobs } = data;
  const url = `${publicEnv().NEXT_PUBLIC_SITE_URL}/${locale}/company/${org.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: org.name,
    url: org.website ?? url,
    logo: orgLogoUrl(org.logo_path) ?? undefined,
    description: org.description ?? undefined,
    address: org.city
      ? { "@type": "PostalAddress", addressLocality: org.city }
      : undefined,
  };
  return (
    <article className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <Link
        href="/companies"
        className="text-sm text-muted-foreground hover:underline"
      >
        ← {t("allEmployers")}
      </Link>
      <header className="space-y-2">
        <div className="flex items-center gap-4">
          <OrgLogo path={org.logo_path} size={72} className="rounded-2xl" />
          <h1 className="min-w-0 text-3xl font-bold">{org.name}</h1>
        </div>
        <p className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1 text-brand-text">
            <BadgeCheck className="size-4" aria-hidden="true" />
            {t("verified")}
          </span>
          {org.industry ? <span>{org.industry}</span> : null}
          {org.size_range ? (
            <span>{t("size", { range: org.size_range })}</span>
          ) : null}
          {org.city ? (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-4" aria-hidden="true" />
              {org.city}
            </span>
          ) : null}
          {org.website ? (
            <a
              href={org.website}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-1 underline"
            >
              <Globe className="size-4" aria-hidden="true" />
              {t("website")}
            </a>
          ) : null}
        </p>
      </header>
      {org.description ? (
        <p className="whitespace-pre-line text-foreground">{org.description}</p>
      ) : null}
      <section aria-labelledby="open-roles" className="space-y-3">
        <h2 id="open-roles" className="text-xl font-semibold">
          {t("openRoles", { count: jobs.length })}
        </h2>
        {jobs.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            {t("noRoles")}{" "}
            <Link href="/jobs" className="underline">
              {t("browseJobs")}
            </Link>
          </p>
        ) : (
          <ul className="space-y-3">
            {jobs.map((j) => (
              <JobCard
                key={j.id}
                job={{ ...j, org_name: org.name, org_verified: true }}
              />
            ))}
          </ul>
        )}
      </section>
      <ClientMessages ns={["passport.share"]}>
        <ShareButtons url={url} text={org.name} />
      </ClientMessages>
    </article>
  );
}
