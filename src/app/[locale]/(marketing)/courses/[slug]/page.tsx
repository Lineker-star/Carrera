import { ClientMessages } from "@/i18n/client-messages-provider";
import { ShareButtons } from "@/features/passport/share-buttons";
import {
  Clock,
  Download,
  FileText,
  HelpCircle,
  Mic,
  PlayCircle,
  ClipboardList,
  Type,
} from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { EnrollButton, ReviewForm } from "@/features/academy/learner-actions";
import { Link } from "@/i18n/navigation";
import { publicEnv } from "@/lib/env";
import { cn } from "@/lib/utils";
import { trackView } from "@/server/analytics/track";
import { getCurrentUser } from "@/server/auth/guards";
import {
  getCourseBySlug,
  getMyEnrollment,
  getOutline,
  getReviews,
} from "@/server/queries/academy";
import { getProductByCode, paymentsLive } from "@/server/queries/payments";

const ICONS = {
  video: PlayCircle,
  audio: Mic,
  text: Type,
  pdf: FileText,
  quiz: HelpCircle,
  assignment: ClipboardList,
} as const;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/courses/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  const c = await getCourseBySlug(slug);
  if (!c || c.status !== "published")
    return { title: "Carreraa", robots: { index: false } };
  return {
    title: c.title,
    description: c.subtitle ?? c.description.slice(0, 155),
    alternates: { canonical: `/${locale}/courses/${c.slug}` },
    openGraph: {
      title: c.title,
      description: c.subtitle ?? undefined,
      type: "website",
    },
  };
}

export default async function CoursePage({
  params,
}: PageProps<"/[locale]/courses/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const course = await getCourseBySlug(slug);
  if (!course) notFound();
  const l = (locale === "en" ? "en" : "fr") as "en" | "fr";
  const [t, tc, format, user, outline, reviews] = await Promise.all([
    getTranslations("academy.course"),
    getTranslations("academy.card"),
    getFormatter(),
    getCurrentUser(),
    getOutline(course.id),
    getReviews(course.id),
  ]);
  if (user) await trackView("course_viewed", course.id);
  const enrollment = user ? await getMyEnrollment(course.id, user.id) : null;
  const isPublished = course.status === "published";
  const paidProductId =
    course.price_minor > 0 && (await paymentsLive())
      ? ((await getProductByCode(`course:${course.id}`))?.id ?? null)
      : null;
  const url = `${publicEnv().NEXT_PUBLIC_SITE_URL}/${locale}/courses/${course.slug}`;
  const skills = (course.course_skills ?? []).filter((s) => s.skills);
  const lessonsCount = outline.reduce((n, m) => n + m.lessons.length, 0);
  const price =
    course.price_minor === 0
      ? tc("free")
      : format.number(course.price_minor, {
          style: "currency",
          currency: course.currency,
          maximumFractionDigits: 0,
        });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.subtitle ?? course.description.slice(0, 300),
    url,
    inLanguage: course.language,
    provider: {
      "@type": "Organization",
      name: course.instructor_name ?? "Carreraa",
    },
    educationalLevel: course.level,
    teaches: skills.map(
      (s) => (s.skills!.name as { en: string; fr: string })[l],
    ),
    offers: {
      "@type": "Offer",
      price: course.price_minor,
      priceCurrency: course.currency,
      category: course.price_minor === 0 ? "Free" : "Paid",
    },
    aggregateRating:
      course.rating_count > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: course.rating_avg,
            reviewCount: course.rating_count,
          }
        : undefined,
    hasCourseInstance: { "@type": "CourseInstance", courseMode: "online" },
  };

  return (
    <ClientMessages
      ns={["academy.course", "academy.reviews", "passport.share"]}
    >
      <article className="mx-auto max-w-4xl space-y-8 px-4 py-8 md:py-12">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <header className="space-y-3">
          {!isPublished ? (
            <p role="status" className="rounded-md bg-warning/15 p-3 text-sm">
              {t("notPublished", {
                status: t(`status.${course.status}` as "status.draft"),
              })}
            </p>
          ) : null}
          <h1 className="text-3xl font-bold md:text-4xl">{course.title}</h1>
          {course.subtitle ? (
            <p className="text-lg text-muted-foreground">{course.subtitle}</p>
          ) : null}
          <p className="text-sm text-muted-foreground">
            {t("by", { name: course.instructor_name ?? "Carreraa" })} ·{" "}
            {tc(`level.${course.level}` as "level.beginner")} ·{" "}
            {course.language.toUpperCase()}
            {course.rating_count > 0
              ? ` · ★ ${course.rating_avg} (${course.rating_count})`
              : ""}
          </p>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
            {course.est_minutes > 0 ? (
              <li className="inline-flex items-center gap-1">
                <Clock className="size-4" aria-hidden="true" />
                {tc("minutes", { count: course.est_minutes })}
              </li>
            ) : null}
            {course.est_data_mb > 0 ? (
              <li className="inline-flex items-center gap-1">
                <Download className="size-4" aria-hidden="true" />
                {t("dataSize", { mb: course.est_data_mb })}
              </li>
            ) : null}
            <li>{t("lessons", { count: lessonsCount })}</li>
            {course.certificate_enabled ? <li>{t("certificate")}</li> : null}
          </ul>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <span className="text-2xl font-bold">{price}</span>
            {isPublished ? (
              enrollment ? (
                <Link
                  href={`/learn/${course.slug}`}
                  className={cn(buttonVariants({ size: "lg" }), "min-h-12")}
                >
                  {enrollment.completed_at ? t("review") : t("continue")}
                </Link>
              ) : course.price_minor > 0 ? (
                paidProductId ? (
                  <Link
                    href={
                      user
                        ? `/checkout/${paidProductId}`
                        : `/sign-in?next=${encodeURIComponent(`/courses/${course.slug}`)}`
                    }
                    className={cn(buttonVariants({ size: "lg" }), "min-h-12")}
                  >
                    {user ? t("buy", { price }) : t("signInToEnroll")}
                  </Link>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {t("paidSoon")}
                  </p>
                )
              ) : (
                <EnrollButton
                  courseId={course.id}
                  slug={course.slug}
                  signedIn={Boolean(user)}
                />
              )
            ) : null}
          </div>
          <ShareButtons
            url={`${publicEnv().NEXT_PUBLIC_SITE_URL}/${locale}/courses/${course.slug}`}
            text={course.title}
          />
        </header>

        <section aria-labelledby="about-h" className="space-y-2">
          <h2 id="about-h" className="text-xl font-semibold">
            {t("about")}
          </h2>
          <p className="whitespace-pre-line">{course.description}</p>
        </section>

        {skills.length > 0 ? (
          <section aria-labelledby="skills-h" className="space-y-2">
            <h2 id="skills-h" className="text-xl font-semibold">
              {t("skillsGained")}
            </h2>
            <ul className="flex flex-wrap gap-2">
              {skills.map((s) => (
                <li
                  key={s.skills!.id}
                  className="rounded-full bg-secondary px-3 py-1 text-sm text-secondary-foreground"
                >
                  {(s.skills!.name as { en: string; fr: string })[l]}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="outline-h" className="space-y-3">
          <h2 id="outline-h" className="text-xl font-semibold">
            {t("outline")}
          </h2>
          {outline.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noOutline")}</p>
          ) : (
            <ol className="space-y-3">
              {outline.map((m) => (
                <li key={m.id} className="rounded-xl border bg-card">
                  <h3 className="border-b p-3 font-medium">{m.title}</h3>
                  <ul className="divide-y">
                    {m.lessons.map((ls) => {
                      const Icon =
                        ICONS[ls.type as keyof typeof ICONS] ?? FileText;
                      return (
                        <li
                          key={ls.id}
                          className="flex items-center gap-3 p-3 text-sm"
                        >
                          <Icon
                            className="size-4 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span className="min-w-0 flex-1">{ls.title}</span>
                          {ls.is_preview ? (
                            <span className="text-xs text-brand-text">
                              {t("preview")}
                            </span>
                          ) : null}
                          {ls.duration_sec > 0 ? (
                            <span className="text-xs text-muted-foreground">
                              {Math.max(1, Math.round(ls.duration_sec / 60))}{" "}
                              min
                            </span>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="reviews-h" className="space-y-3">
          <h2 id="reviews-h" className="text-xl font-semibold">
            {t("reviews")}
          </h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noReviews")}</p>
          ) : (
            <ul className="space-y-2">
              {reviews.map((r, i) => (
                <li key={i} className="rounded-xl border bg-card p-3 text-sm">
                  <p
                    aria-label={t("ratingAria", { rating: r.rating })}
                    className="font-medium"
                  >
                    {"★".repeat(r.rating)}
                    {"☆".repeat(5 - r.rating)}
                  </p>
                  {r.comment ? <p className="mt-1">{r.comment}</p> : null}
                </li>
              ))}
            </ul>
          )}
          {enrollment ? (
            <ReviewForm
              courseId={course.id}
              initial={
                user
                  ? (() => {
                      const mine = reviews.find((r) => r.user_id === user.id);
                      return mine
                        ? { rating: mine.rating, comment: mine.comment }
                        : undefined;
                    })()
                  : undefined
              }
            />
          ) : null}
        </section>
      </article>
    </ClientMessages>
  );
}
