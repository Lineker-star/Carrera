import { ClientMessages } from "@/i18n/client-messages-provider";
import {
  Briefcase,
  ExternalLink,
  FileText,
  GraduationCap,
  MapPin,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { TrustBadge } from "@/components/brand/trust-badge";
import { VerifiedBadge } from "@/components/brand/verified-badge";
import { EndorseButton } from "@/features/passport/endorse-button";
import { ShareButtons } from "@/features/passport/share-buttons";
import { Link } from "@/i18n/navigation";
import { publicEnv } from "@/lib/env";
import { getCurrentUser } from "@/server/auth/guards";
import { recordProfileView } from "@/server/queries/profile-views";
import { getPublicRecommendations } from "@/server/queries/recommendations";
import { RecommendationList } from "@/features/passport/recommendation-list";
import { RecommendForm } from "@/features/passport/recommendation-forms";
import {
  avatarUrl,
  getMyEndorsementsGiven,
  getPublicProfile,
  portfolioMediaUrl,
} from "@/server/queries/passport";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/u/[handle]">): Promise<Metadata> {
  const { locale, handle } = await params;
  const p = await getPublicProfile(handle);
  if (!p) return { title: "Carreraa", robots: { index: false } };
  const t = await getTranslations({ locale, namespace: "passport.public" });
  const title = `${p.full_name ?? p.handle} — ${t("metaSuffix")}`;
  const description = p.headline ?? t("metaDescription");
  return {
    title,
    description,
    alternates: { canonical: `/${locale}/u/${p.handle}` },
    openGraph: { title, description, type: "profile" },
  };
}

export default async function PublicProfilePage({
  params,
}: PageProps<"/[locale]/u/[handle]">) {
  const { locale, handle } = await params;
  setRequestLocale(locale);
  const p = await getPublicProfile(handle);
  if (!p) notFound();
  const l = (locale === "en" ? "en" : "fr") as "en" | "fr";
  const [t, format, viewer, recs, tr] = await Promise.all([
    getTranslations("passport.public"),
    getFormatter(),
    getCurrentUser(),
    getPublicRecommendations(p.id),
    getTranslations("passport.recommend"),
  ]);
  if (viewer && viewer.id !== p.id) await recordProfileView(p.id);
  const given =
    viewer && viewer.id !== p.id
      ? await getMyEndorsementsGiven(viewer.id, p.id)
      : new Set<string>();
  const url = `${publicEnv().NEXT_PUBLIC_SITE_URL}/${locale}/u/${p.handle}`;
  const avatar = avatarUrl(p.avatar_path);
  const place = [p.city, p.region].filter(Boolean).join(", ");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: p.full_name ?? p.handle,
    jobTitle: p.headline ?? undefined,
    url,
    image: avatar ?? undefined,
    address: place
      ? {
          "@type": "PostalAddress",
          addressLocality: p.city,
          addressCountry: p.country_code,
        }
      : undefined,
    knowsAbout: p.skills?.map((s) => s.name[l]),
  };

  return (
    <ClientMessages
      ns={["passport.endorse", "passport.share", "passport.recommend"]}
    >
      <article className="mx-auto max-w-3xl space-y-8 px-4 py-8 md:py-12">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <header className="flex flex-wrap items-center gap-4">
          {avatar ? (
            <Image
              src={avatar}
              alt=""
              width={96}
              height={96}
              className="size-24 rounded-full object-cover"
              priority
            />
          ) : (
            <span
              aria-hidden="true"
              className="grid size-24 place-items-center rounded-full bg-secondary text-3xl font-bold text-secondary-foreground"
            >
              {(p.full_name ?? p.handle).slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold">{p.full_name ?? p.handle}</h1>
            {p.headline ? (
              <p className="text-lg text-muted-foreground">{p.headline}</p>
            ) : null}
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              {place ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-4" aria-hidden="true" />
                  {place}
                </span>
              ) : null}
              {p.open_to_work ? (
                <span className="font-medium text-brand-text">
                  {t("openToWork")}
                </span>
              ) : null}
            </p>
          </div>
        </header>

        {p.bio ? (
          <section aria-labelledby="about-h">
            <h2 id="about-h" className="text-xl font-semibold">
              {t("about")}
            </h2>
            <p className="mt-2 whitespace-pre-line">{p.bio}</p>
          </section>
        ) : null}

        {p.skills && p.skills.length > 0 ? (
          <section aria-labelledby="skills-h" className="space-y-3">
            <h2 id="skills-h" className="text-xl font-semibold">
              {t("skills")}
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {p.skills.map((s) => (
                <li
                  key={s.skill_id}
                  className="space-y-2 rounded-xl border bg-card p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{s.name[l]}</span>
                    <span className="text-sm text-muted-foreground">
                      {t("level", { level: s.level })}
                    </span>
                  </div>
                  <div
                    role="img"
                    aria-label={t("levelAria", { level: s.level })}
                    className="flex gap-1"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <span
                        key={n}
                        className={`h-1.5 flex-1 rounded-full ${n <= s.level ? "bg-brand" : "bg-muted"}`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex flex-wrap items-center gap-2">
                      <TrustBadge source={s.source} />
                      {s.endorsements > 0 ? (
                        <span className="text-xs text-muted-foreground">
                          {t("endorsements", { count: s.endorsements })}
                        </span>
                      ) : null}
                    </span>
                    {viewer && viewer.id !== p.id ? (
                      <EndorseButton
                        userId={p.id}
                        skillId={s.skill_id}
                        skillName={s.name[l]}
                        endorsed={given.has(s.skill_id)}
                      />
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {p.experience && p.experience.length > 0 ? (
          <section aria-labelledby="exp-h" className="space-y-3">
            <h2
              id="exp-h"
              className="flex items-center gap-2 text-xl font-semibold"
            >
              <Briefcase className="size-5" aria-hidden="true" />
              {t("experience")}
            </h2>
            <ul className="space-y-3">
              {p.experience.map((e, i) => (
                <li key={i} className="rounded-xl border bg-card p-4">
                  <p className="font-medium">{e.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {e.company}
                    {e.location ? ` · ${e.location}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {format.dateTime(new Date(e.start_date), {
                      month: "short",
                      year: "numeric",
                    })}{" "}
                    –{" "}
                    {e.end_date
                      ? format.dateTime(new Date(e.end_date), {
                          month: "short",
                          year: "numeric",
                        })
                      : t("present")}
                  </p>
                  {e.description ? (
                    <p className="mt-2 text-sm whitespace-pre-line">
                      {e.description}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {p.education && p.education.length > 0 ? (
          <section aria-labelledby="edu-h" className="space-y-3">
            <h2
              id="edu-h"
              className="flex items-center gap-2 text-xl font-semibold"
            >
              <GraduationCap className="size-5" aria-hidden="true" />
              {t("education")}
            </h2>
            <ul className="space-y-3">
              {p.education.map((e, i) => (
                <li key={i} className="rounded-xl border bg-card p-4">
                  <p className="font-medium">
                    {e.degree}
                    {e.field ? ` — ${e.field}` : ""}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {e.institution}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {e.start_year} – {e.end_year ?? t("present")}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {p.portfolio && p.portfolio.length > 0 ? (
          <section aria-labelledby="port-h" className="space-y-3">
            <h2 id="port-h" className="text-xl font-semibold">
              {t("portfolio")}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {p.portfolio.map((i, idx) => {
                const img = i.media_paths.find((m) => !m.endsWith(".pdf"));
                const pdf = i.media_paths.find((m) => m.endsWith(".pdf"));
                return (
                  <li
                    key={idx}
                    className="overflow-hidden rounded-xl border bg-card"
                  >
                    {img ? (
                      <Image
                        src={portfolioMediaUrl(img)}
                        alt=""
                        width={640}
                        height={360}
                        className="aspect-video w-full object-cover"
                        loading="lazy"
                      />
                    ) : null}
                    <div className="space-y-1 p-4">
                      <p className="font-medium">{i.title}</p>
                      {i.description ? (
                        <p className="text-sm text-muted-foreground">
                          {i.description}
                        </p>
                      ) : null}
                      <div className="flex flex-wrap gap-3 pt-1 text-sm">
                        {i.url ? (
                          <a
                            href={i.url}
                            target="_blank"
                            rel="noreferrer noopener nofollow ugc"
                            className="inline-flex min-h-11 items-center gap-1 underline"
                          >
                            <ExternalLink
                              className="size-4"
                              aria-hidden="true"
                            />
                            {t("openLink")}
                          </a>
                        ) : null}
                        {pdf ? (
                          <a
                            href={portfolioMediaUrl(pdf)}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="inline-flex min-h-11 items-center gap-1 underline"
                          >
                            <FileText className="size-4" aria-hidden="true" />
                            PDF
                          </a>
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {p.credentials && p.credentials.length > 0 ? (
          <section aria-labelledby="cred-h" className="space-y-3">
            <h2 id="cred-h" className="text-xl font-semibold">
              {t("credentials")}
            </h2>
            <ul className="space-y-2">
              {p.credentials.map((c) => (
                <li
                  key={c.code}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-4"
                >
                  <div>
                    <p className="font-medium">{c.title[l]}</p>
                    <p className="text-sm text-muted-foreground">
                      {c.issuer_name} ·{" "}
                      {format.dateTime(new Date(c.issued_at), {
                        dateStyle: "medium",
                      })}
                    </p>
                  </div>
                  <span className="flex items-center gap-3">
                    <VerifiedBadge />
                    <Link
                      href={`/verify/${c.code}`}
                      className="inline-flex min-h-11 items-center text-sm underline"
                    >
                      {t("verify")}
                    </Link>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {recs.length > 0 || (viewer && viewer.id !== p.id) ? (
          <section aria-labelledby="rec-h" className="space-y-3">
            <h2 id="rec-h" className="text-xl font-semibold">
              {tr("publicTitle")}
            </h2>
            {recs.length > 0 ? <RecommendationList items={recs} /> : null}
            {viewer && viewer.id !== p.id ? (
              <RecommendForm userId={p.id} name={p.full_name ?? p.handle} />
            ) : null}
          </section>
        ) : null}

        <footer className="space-y-2 border-t pt-6">
          <h2 className="text-sm font-semibold">{t("share")}</h2>
          <ShareButtons url={url} text={p.full_name ?? p.handle} />
        </footer>
      </article>
    </ClientMessages>
  );
}
