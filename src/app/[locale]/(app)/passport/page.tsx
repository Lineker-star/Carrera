import { ExternalCertificates } from "@/features/partners/external-certificates";
import { partnerUrl, ACADEXXA_VERIFY_PATH } from "@/lib/partners";
import { listMyExternalCertificates } from "@/server/queries/partners";
import { Download, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import {
  AvatarUpload,
  CredentialsWallet,
  EducationSection,
  ExperienceSection,
  HandleForm,
  PassportSkills,
  PortfolioSection,
  VisibilityForm,
  type VisibilityState,
} from "@/features/passport/passport-forms";
import { ShareButtons } from "@/features/passport/share-buttons";
import { VISIBILITY_SECTIONS } from "@/features/passport/schemas";
import { Link } from "@/i18n/navigation";
import { publicEnv } from "@/lib/env";
import { cn } from "@/lib/utils";
import { requireOnboardedUser } from "@/server/auth/guards";
import { getPassport } from "@/server/queries/passport";
import { getMyProfileViews } from "@/server/queries/profile-views";
import { getMyRecommendations } from "@/server/queries/recommendations";
import { RecommendationList } from "@/features/passport/recommendation-list";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/passport">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "passport" });
  return { title: t("title") };
}

function Section({
  id,
  title,
  intro,
  children,
}: {
  id: string;
  title: string;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="space-y-3 rounded-xl border bg-card p-5"
    >
      <div>
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {intro ? (
          <p className="mt-1 text-sm text-muted-foreground">{intro}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export default async function PassportPage({
  params,
}: PageProps<"/[locale]/passport">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { user } = await requireOnboardedUser("/passport");
  const [t, tp, p, externalCerts, recs, tr, views, tv, format] =
    await Promise.all([
      getTranslations("passport"),
      getTranslations("partners"),
      getPassport(user.id),
      listMyExternalCertificates(user.id),
      getMyRecommendations(),
      getTranslations("passport.recommend"),
      getMyProfileViews(30),
      getTranslations("passport.views"),
      getFormatter(),
    ]);
  const siteUrl = publicEnv().NEXT_PUBLIC_SITE_URL;
  const vis = (p.profile.visibility ?? {}) as Record<string, string>;
  const visState: VisibilityState = {
    profile: vis.profile === "public" ? "public" : "private",
    sections: Object.fromEntries(
      VISIBILITY_SECTIONS.map((s) => [
        s,
        vis[s] === "private" ? "private" : "public",
      ]),
    ) as VisibilityState["sections"],
    open_to_work: p.profile.open_to_work,
    browse_private: vis.views === "private",
    hasHandle: Boolean(p.profile.handle),
  };
  const publicUrl = p.profile.handle
    ? `${siteUrl}/${locale}/u/${p.profile.handle}`
    : null;

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{t("title")}</h1>
          <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {visState.profile === "public" && p.profile.handle ? (
            <Link
              href={`/u/${p.profile.handle}`}
              className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
            >
              <ExternalLink aria-hidden="true" />
              {t("viewPublic")}
            </Link>
          ) : null}
          {(["fr", "en"] as const).map((lang) => (
            <a
              key={lang}
              href={`/api/cv?lang=${lang}`}
              className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
            >
              <Download aria-hidden="true" />
              {t("exportCv", { lang: lang.toUpperCase() })}
            </a>
          ))}
        </div>
      </div>

      <Section
        id="identity-h"
        title={t("identity.title")}
        intro={t("identity.intro")}
      >
        <HandleForm
          handle={p.profile.handle}
          publicUrlBase={`${siteUrl}`.replace(/^https?:\/\//, "")}
        />
        <AvatarUpload />
        <VisibilityForm initial={visState} />
        {publicUrl && visState.profile === "public" ? (
          <div className="space-y-2 border-t pt-3">
            <p className="text-sm font-medium">{t("share.title")}</p>
            <ShareButtons url={publicUrl} text={p.profile.full_name ?? ""} />
          </div>
        ) : null}
      </Section>

      <Section
        id="skills-h"
        title={t("skills.title")}
        intro={t("skills.intro")}
      >
        <PassportSkills skills={p.skills} />
      </Section>

      <Section id="exp-h" title={t("experience.title")}>
        <ExperienceSection rows={p.experiences} />
      </Section>

      <Section id="edu-h" title={t("education.title")}>
        <EducationSection rows={p.educations} />
      </Section>

      <Section
        id="port-h"
        title={t("portfolio.title")}
        intro={t("portfolio.intro")}
      >
        <PortfolioSection rows={p.portfolio} />
      </Section>

      <Section
        id="wallet-h"
        title={t("wallet.title")}
        intro={t("wallet.intro")}
      >
        <CredentialsWallet rows={p.credentials} siteUrl={siteUrl} />
      </Section>

      <Section id="views-h" title={tv("title")} intro={tv("intro")}>
        <div className="space-y-3">
          <p className="text-sm font-medium">
            {tv("summary", { count: views.total, days: views.days })}
          </p>
          {views.viewers.length > 0 ? (
            <ul className="divide-y rounded-xl border">
              {views.viewers.map((v) => (
                <li
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                >
                  <span className="min-w-0">
                    {v.handle ? (
                      <Link
                        href={`/u/${v.handle}`}
                        className="font-semibold hover:underline"
                      >
                        {v.name ?? v.handle}
                      </Link>
                    ) : (
                      <span className="font-semibold">{v.name ?? "—"}</span>
                    )}
                    {v.headline ? (
                      <span className="block truncate text-xs text-muted-foreground">
                        {v.headline}
                      </span>
                    ) : null}
                  </span>
                  <time
                    dateTime={v.last_viewed}
                    className="text-xs text-muted-foreground"
                  >
                    {format.dateTime(new Date(v.last_viewed), {
                      dateStyle: "medium",
                    })}
                  </time>
                </li>
              ))}
            </ul>
          ) : null}
          {views.total > views.viewers.length ? (
            <p className="text-xs text-muted-foreground">{tv("hidden")}</p>
          ) : null}
          {views.total === 0 ? (
            <p className="text-sm text-muted-foreground">{tv("empty")}</p>
          ) : null}
        </div>
      </Section>

      <Section id="rec-h" title={tr("title")} intro={tr("intro")}>
        <div className="space-y-4">
          {recs.received.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {tr("emptyReceived")}
            </p>
          ) : (
            <RecommendationList items={recs.received} manage="recipient" />
          )}
          {recs.given.length > 0 ? (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">{tr("given")}</h3>
              <RecommendationList items={recs.given} manage="author" />
            </div>
          ) : null}
        </div>
      </Section>

      <Section id="ext-h" title={tp("certs.title")} intro={tp("certs.intro")}>
        <ExternalCertificates
          rows={externalCerts}
          verifyUrl={partnerUrl("acadexxa", ACADEXXA_VERIFY_PATH, "verify")}
        />
      </Section>
    </div>
  );
}
