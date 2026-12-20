import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { PersonName } from "@/features/network/post-parts";
import { ReportButton } from "@/features/network/report-button";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { getStartup } from "@/server/queries/hub";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/hub/startups/[slug]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "hub.startups" });
  return { title: t("title"), robots: { index: false } };
}

export default async function StartupPage({
  params,
}: PageProps<"/[locale]/hub/startups/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const { user } = await requireOnboardedUser(`/hub/startups/${slug}`);
  const [t, s] = await Promise.all([
    getTranslations("hub.startups"),
    getStartup(slug),
  ]);
  if (!s) notFound();
  return (
    <article className="space-y-4">
      <Link
        href="/hub/startups"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("back")}
      </Link>
      <header className="space-y-2 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h1 className="text-2xl font-bold">{s.name}</h1>
          <Badge variant="outline">{t(`stages.${s.stage as "idea"}`)}</Badge>
        </div>
        <p>{s.tagline}</p>
        <p className="text-sm text-muted-foreground">
          {t("founder")}: <PersonName person={s.owner} />
          {[s.sector, s.city].filter(Boolean).length
            ? ` · ${[s.sector, s.city].filter(Boolean).join(" · ")}`
            : ""}
        </p>
        {s.looking_for.length ? (
          <p className="text-sm">
            {t("lookingFor")}:{" "}
            {s.looking_for
              .map((k) => t(`looking.${k as "funding"}`))
              .join(", ")}
          </p>
        ) : null}
        {s.website ? (
          <a
            href={s.website}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex min-h-11 items-center text-sm font-medium text-brand-text underline"
          >
            {s.website}
            <span className="sr-only"> {t("opensNewTab")}</span>
          </a>
        ) : null}
      </header>
      {s.description ? (
        <p className="rounded-xl border bg-card p-4 text-sm whitespace-pre-wrap">
          {s.description}
        </p>
      ) : null}
      {s.owner_id !== user.id ? (
        <ReportButton type="startup" id={s.id} />
      ) : null}
    </article>
  );
}
