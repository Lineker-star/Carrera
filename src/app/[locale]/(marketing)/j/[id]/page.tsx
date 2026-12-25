import { ClientMessages } from "@/i18n/client-messages-provider";
import { PartnerSuggestions } from "@/features/partners/partner-suggestions";
import { ShareButtons } from "@/features/passport/share-buttons";
import {
  BadgeCheck,
  ExternalLink,
  Mail,
  MapPin,
  ShieldAlert,
} from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import {
  ApplyPanel,
  ReportButton,
  SaveJobButton,
} from "@/features/jobs/job-actions";
import { formatSalary } from "@/features/jobs/format";
import { Link } from "@/i18n/navigation";
import { publicEnv } from "@/lib/env";
import { aiConfigured } from "@/server/ai/provider";
import { MarkdownLite } from "@/lib/markdown-lite";
import { cn } from "@/lib/utils";
import { trackView } from "@/server/analytics/track";
import { getCurrentUser } from "@/server/auth/guards";
import {
  bumpJobView,
  getPublicJob,
  listMyDocuments,
} from "@/server/queries/jobs";

const EMPLOYMENT: Record<string, string> = {
  full_time: "FULL_TIME",
  part_time: "PART_TIME",
  internship: "INTERN",
  apprenticeship: "INTERN",
  contract: "CONTRACTOR",
  freelance: "CONTRACTOR",
  volunteer: "VOLUNTEER",
};
const UNIT: Record<string, string> = {
  month: "MONTH",
  year: "YEAR",
  hour: "HOUR",
  project: "MONTH",
};

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/j/[id]">): Promise<Metadata> {
  const { locale, id } = await params;
  const data = await getPublicJob(id);
  if (!data) return { title: "Carreraa", robots: { index: false } };
  const live = data.job.status === "published";
  return {
    title: `${data.job.title} — ${data.org.name}`,
    description: data.job.description.slice(0, 155),
    alternates: { canonical: `/${locale}/j/${id}` },
    robots: live ? undefined : { index: false },
    openGraph: {
      title: `${data.job.title} — ${data.org.name}`,
      type: "website",
    },
  };
}

export default async function PublicJobPage({
  params,
}: PageProps<"/[locale]/j/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const l = locale === "en" ? "en" : "fr";
  const data = await getPublicJob(id);
  if (!data) notFound();
  const { job, org } = data;
  const user = await getCurrentUser();
  if (user) await trackView("job_viewed", job.id);
  const [t, tj, format, docs] = await Promise.all([
    getTranslations("jobs.detail"),
    getTranslations("jobs"),
    getFormatter(),
    user ? listMyDocuments(user.id) : Promise.resolve([]),
  ]);
  const live = job.status === "published";
  if (live && !data.member) await bumpJobView(id);
  const salary = formatSalary(job, (n, c) =>
    format.number(n, {
      style: "currency",
      currency: c,
      maximumFractionDigits: 0,
    }),
  );
  const url = `${publicEnv().NEXT_PUBLIC_SITE_URL}/${locale}/j/${id}`;

  const jsonLd = live
    ? {
        "@context": "https://schema.org",
        "@type": "JobPosting",
        title: job.title,
        description: [job.description, job.responsibilities, job.requirements]
          .filter(Boolean)
          .join("\n\n"),
        datePosted: job.published_at,
        validThrough: job.expires_at,
        employmentType: EMPLOYMENT[job.type] ?? "OTHER",
        hiringOrganization: {
          "@type": "Organization",
          name: org.name,
          ...(org.website ? { sameAs: org.website } : {}),
        },
        jobLocation: {
          "@type": "Place",
          address: {
            "@type": "PostalAddress",
            addressLocality: job.city ?? undefined,
            addressRegion: job.region ?? undefined,
            addressCountry: job.country_code,
          },
        },
        ...(job.workplace === "remote"
          ? { jobLocationType: "TELECOMMUTE" }
          : {}),
        directApply: job.apply_method === "platform",
        url,
        ...(job.salary_visible && (job.salary_min_minor || job.salary_max_minor)
          ? {
              baseSalary: {
                "@type": "MonetaryAmount",
                currency: job.currency,
                value: {
                  "@type": "QuantitativeValue",
                  ...(job.salary_min_minor
                    ? { minValue: job.salary_min_minor }
                    : {}),
                  ...(job.salary_max_minor
                    ? { maxValue: job.salary_max_minor }
                    : {}),
                  unitText: UNIT[job.salary_period] ?? "MONTH",
                },
              },
            }
          : {}),
      }
    : null;

  const match = data.match;
  return (
    <ClientMessages
      ns={[
        "jobs.actions",
        "jobs.alerts",
        "jobs.applications",
        "jobs.apply",
        "jobs.report",
        "passport.share",
      ]}
    >
      <article className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        {jsonLd ? (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
            }}
          />
        ) : null}
        {!live ? (
          <p
            role="status"
            className="rounded-lg border border-dashed p-3 text-sm"
          >
            {t("notLive", { status: tj(`status.${job.status}`) })}
            {job.review_notes ? ` — ${job.review_notes}` : ""}
          </p>
        ) : null}
        <header className="space-y-2">
          <h1 className="text-3xl font-bold">{job.title}</h1>
          <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
            <Link
              href={`/company/${org.slug}`}
              className="font-medium text-foreground hover:underline"
            >
              {org.name}
            </Link>
            {org.verified ? (
              <span className="inline-flex items-center gap-1 text-sm text-brand-text">
                <BadgeCheck className="size-4" aria-hidden="true" />
                {tj("verifiedEmployer")}
              </span>
            ) : (
              <span className="text-xs">{t("unverified")}</span>
            )}
          </p>
          <ul className="flex flex-wrap gap-2 text-sm">
            <li className="rounded-full bg-muted px-3 py-1">
              {tj(`types.${job.type}`)}
            </li>
            <li className="rounded-full bg-muted px-3 py-1">
              {tj(`workplaces.${job.workplace}`)}
            </li>
            {job.city ? (
              <li className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1">
                <MapPin className="size-3.5" aria-hidden="true" />
                {[job.city, job.region].filter(Boolean).join(", ")}
              </li>
            ) : null}
            {salary ? (
              <li className="rounded-full bg-muted px-3 py-1">
                {salary} / {tj(`periods.${job.salary_period}`)}
              </li>
            ) : null}
            {job.experience_level ? (
              <li className="rounded-full bg-muted px-3 py-1">
                {tj(`experience.${job.experience_level}`)}
              </li>
            ) : null}
          </ul>
          {job.expires_at ? (
            <p className="text-xs text-muted-foreground">
              {t("closes", {
                date: format.dateTime(new Date(job.expires_at), {
                  dateStyle: "medium",
                }),
              })}
            </p>
          ) : null}
          <ShareButtons
            url={`${publicEnv().NEXT_PUBLIC_SITE_URL}/${locale}/j/${job.id}`}
            text={`${job.title} — ${org.name}`}
          />
        </header>

        <aside
          className="flex gap-3 rounded-xl border border-brand/40 bg-brand/5 p-4 text-sm"
          aria-label={t("safetyTitle")}
        >
          <ShieldAlert
            className="mt-0.5 size-5 shrink-0 text-brand-text"
            aria-hidden="true"
          />
          <p>{t("safety")}</p>
        </aside>

        {match && live ? (
          <section
            aria-labelledby="match"
            className="space-y-2 rounded-xl border bg-card p-4"
          >
            <h2 id="match" className="font-semibold">
              {t("matchTitle", { score: match.score })}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("matchSummary", {
                have: match.matched.length,
                total: match.total,
              })}
            </p>
            {match.missing.length ? (
              <p className="text-sm">
                <span className="font-medium">{t("missing")}</span>{" "}
                {match.missing.map((m) => m.name[l]).join(", ")}
              </p>
            ) : null}
            {match.partial.length ? (
              <p className="text-sm">
                <span className="font-medium">{t("partial")}</span>{" "}
                {match.partial.map((m) => m.name[l]).join(", ")}
              </p>
            ) : null}
          </section>
        ) : null}

        <section aria-labelledby="about" className="space-y-1">
          <h2 id="about" className="text-xl font-semibold">
            {t("about")}
          </h2>
          <MarkdownLite text={job.description} />
        </section>
        {job.responsibilities ? (
          <section aria-labelledby="resp" className="space-y-1">
            <h2 id="resp" className="text-xl font-semibold">
              {t("responsibilities")}
            </h2>
            <MarkdownLite text={job.responsibilities} />
          </section>
        ) : null}
        {job.requirements ? (
          <section aria-labelledby="req" className="space-y-1">
            <h2 id="req" className="text-xl font-semibold">
              {t("requirements")}
            </h2>
            <MarkdownLite text={job.requirements} />
          </section>
        ) : null}
        {data.skills.length ? (
          <section aria-labelledby="skills" className="space-y-2">
            <h2 id="skills" className="text-xl font-semibold">
              {t("skills")}
            </h2>
            <ul className="flex flex-wrap gap-2">
              {data.skills.map((s) => (
                <li
                  key={s.id}
                  className="rounded-full border px-3 py-1 text-sm"
                >
                  {s.name[l]}{" "}
                  <span className="text-xs text-muted-foreground">
                    · {s.required ? t("required") : t("niceToHave")} · L
                    {s.min_level}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <PartnerSuggestions
          terms={data.skills.flatMap((s) => [s.name.en, s.name.fr])}
        />

        <section aria-labelledby="apply" className="space-y-3">
          <h2 id="apply" className="text-xl font-semibold">
            {t("applyTitle")}
          </h2>
          {!live ? null : data.application ? (
            <p role="status" className="text-sm">
              {t("alreadyApplied")}{" "}
              <Link
                href={`/applications/${data.application.id}`}
                className="underline"
              >
                {t("viewApplication")}
              </Link>
            </p>
          ) : data.member ? (
            <p className="text-sm text-muted-foreground">{t("ownOrg")}</p>
          ) : job.apply_method === "platform" ? (
            user ? (
              <ApplyPanel
                aiEnabled={await aiConfigured()}
                jobId={id}
                questions={job.screening_questions}
                documents={docs.map((d) => ({
                  id: d.id,
                  name: d.original_name ?? "CV",
                }))}
              />
            ) : (
              <Link
                href={{ pathname: "/sign-in", query: { next: `/j/${id}` } }}
                className={cn(buttonVariants({ size: "lg" }), "min-h-12")}
              >
                {t("signInToApply")}
              </Link>
            )
          ) : job.apply_method === "external_url" ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {t("externalNote")}
              </p>
              <a
                href={job.apply_url ?? "#"}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className={cn(buttonVariants({ size: "lg" }), "min-h-12")}
              >
                <ExternalLink aria-hidden="true" />
                {t("applyExternal")}
              </a>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {t("externalNote")}
              </p>
              <a
                href={`mailto:${job.apply_url}`}
                className={cn(buttonVariants({ size: "lg" }), "min-h-12")}
              >
                <Mail aria-hidden="true" />
                {job.apply_url}
              </a>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {live ? (
              <SaveJobButton
                jobId={id}
                saved={data.saved}
                signedIn={Boolean(user)}
              />
            ) : null}
            {live ? (
              <ReportButton type="job" id={id} signedIn={Boolean(user)} />
            ) : null}
            {data.can_manage ? (
              <Link
                href={`/org/${org.slug}/jobs/${id}`}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "min-h-11",
                )}
              >
                {t("manage")}
              </Link>
            ) : null}
          </div>
        </section>
      </article>
    </ClientMessages>
  );
}
