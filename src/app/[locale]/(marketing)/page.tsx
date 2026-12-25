import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  Check,
  GraduationCap,
  ShieldCheck,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Pattern } from "@/components/brand/pattern";
import { Photo, type PhotoKey } from "@/components/brand/photo";
import { PhoneMockup } from "@/components/brand/phone-mockup";
import { buttonVariants } from "@/components/ui/button";
import { InstallApp } from "@/features/app/install-app";
import { StandaloneRedirect } from "@/features/app/standalone-redirect";
import { MobileCtaBar } from "@/features/marketing/mobile-cta-bar";
import { Link } from "@/i18n/navigation";
import { partnerUrl } from "@/lib/partners";
import { publicEnv } from "@/lib/env";
import { cn } from "@/lib/utils";
import { listPublicFaqs } from "@/server/queries/admin";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    alternates: {
      canonical: `/${locale}`,
      languages: { fr: "/fr", en: "/en" },
    },
    openGraph: {
      title: t("title"),
      description: t("description"),
      images: ["/images/friends-laptop.webp"],
    },
  };
}

const pillars: {
  key: "learn" | "prove" | "work" | "grow";
  icon: LucideIcon;
  photo: PhotoKey;
}[] = [
  { key: "learn", icon: BookOpen, photo: "learner" },
  { key: "prove", icon: ShieldCheck, photo: "videoStudy" },
  { key: "work", icon: BriefcaseBusiness, photo: "handsOn" },
  { key: "grow", icon: TrendingUp, photo: "studyPair" },
];

const steps = ["s1", "s2", "s3", "s4"] as const;
const wrap = "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8";
const cta =
  "h-12 bg-highlight px-6 text-base text-highlight-foreground hover:bg-highlight/90";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, ta, tb, te, faqs, tn] = await Promise.all([
    getTranslations("home"),
    getTranslations("app"),
    getTranslations("brand"),
    getTranslations("partners.ecosystem"),
    listPublicFaqs(),
    getTranslations("nav"),
  ]);
  const env = publicEnv();
  const appLinks = {
    playStore: env.NEXT_PUBLIC_PLAY_STORE_URL,
    apk: env.NEXT_PUBLIC_ANDROID_APK_URL,
    appStore: env.NEXT_PUBLIC_APP_STORE_URL,
  };
  const l = locale === "en" ? "en" : "fr";

  return (
    <>
      <StandaloneRedirect />
      <MobileCtaBar start={t("hero.ctaStart")} signIn={tn("signIn")} />

      {/* Hero: photo-led, text left, collage right */}
      <section className="relative overflow-hidden bg-primary text-primary-foreground dark:bg-surface dark:text-foreground">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-navy-800 via-navy-700 to-teal-800 dark:from-navy-900 dark:via-navy-800 dark:to-navy-900"
        />
        <div aria-hidden="true" className="bg-aurora" />
        <Pattern className="opacity-[0.04]" />
        <div
          className={cn(
            wrap,
            "relative grid items-center gap-6 py-8 sm:gap-10 sm:py-16 lg:grid-cols-[1.2fr_1fr] lg:gap-16 lg:py-24",
          )}
        >
          <div>
            <p className="mb-3 inline-block rounded-full bg-highlight px-3 py-1 text-xs font-semibold text-highlight-foreground">
              {t("hero.eyebrow")}
            </p>
            <h1 className="max-w-3xl text-[1.875rem] leading-[1.1] font-extrabold text-balance sm:text-5xl xl:text-6xl">
              {t("hero.title")}
            </h1>
            <p className="mt-3 line-clamp-3 max-w-xl text-base opacity-90 sm:mt-5 sm:line-clamp-none sm:text-lg">
              {t("hero.body")}
            </p>
            <div className="mt-5 flex flex-col gap-3 sm:mt-8 sm:flex-row">
              <Link
                href="/sign-in"
                className={cn(buttonVariants({ size: "lg" }), cta, "gap-2")}
              >
                {t("hero.ctaStart")}
                <ArrowRight
                  className="size-5 rtl:rotate-180"
                  aria-hidden="true"
                />
              </Link>
            </div>
            <InstallApp links={appLinks} className="mt-3 sm:mt-4" />
            <p className="mt-6 hidden text-sm opacity-80 sm:block">
              {t("hero.note")}
            </p>
          </div>

          <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
            <div className="relative aspect-[16/8] overflow-hidden rounded-3xl shadow-2xl ring-1 shadow-black/30 ring-white/25 sm:aspect-[4/3] sm:rounded-[2.5rem] lg:aspect-[5/5]">
              <Photo
                name="friends"
                priority
                sizes="(min-width: 1024px) 45vw, 100vw"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-navy-900/55 via-transparent to-teal-500/10" />
            </div>
            <div
              aria-hidden="true"
              className="absolute -start-3 bottom-8 hidden w-48 overflow-hidden rounded-3xl shadow-xl ring-4 ring-white/30 sm:block lg:-start-10"
            >
              <div className="relative aspect-[4/3]">
                <Photo name="mentoring" sizes="200px" />
              </div>
            </div>
            <div
              aria-hidden="true"
              className="absolute end-3 top-4 flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold text-white shadow-lg glass sm:end-6 sm:top-6"
            >
              <BadgeCheck className="size-5 text-teal-300" />
              {tb("verified")}
            </div>
            <div
              aria-hidden="true"
              className="absolute end-3 bottom-4 hidden items-center gap-2 rounded-2xl px-3.5 py-2 text-sm font-bold text-white shadow-lg glass sm:end-6 sm:bottom-6 sm:flex"
            >
              <GraduationCap className="size-5 text-highlight" />
              {t("pillars.learn.title")} · {t("pillars.prove.title")} ·{" "}
              {t("pillars.work.title")}
            </div>
          </div>
        </div>
      </section>

      {/* Four pillars with photos */}
      <section id="pillars" className="bg-wash">
        <div className={cn(wrap, "py-10 sm:py-16 lg:py-24")}>
          <h2 className="max-w-2xl text-2xl font-bold sm:text-4xl">
            {t("pillars.title")}
          </h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            {t("pillars.subtitle")}
          </p>
          <ul className="hscroll mt-6 sm:mt-10 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible lg:grid-cols-4">
            {pillars.map(({ key, icon: Icon, photo }) => (
              <li
                key={key}
                className="group w-[78%] shrink-0 card-hover snap-start overflow-hidden rounded-3xl border border-border/60 bg-card shadow-soft sm:w-auto"
              >
                <div className="relative aspect-[16/9] overflow-hidden sm:aspect-[4/3]">
                  <Photo
                    name={photo}
                    sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                    className="transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy-900/60 to-transparent" />
                  <span className="absolute start-4 bottom-4 grid size-11 place-items-center rounded-xl bg-highlight text-highlight-foreground shadow-lg">
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                </div>
                <div className="p-4 sm:p-5">
                  <h3 className="text-lg font-bold sm:text-xl">
                    {t(`pillars.${key}.title`)}
                  </h3>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {t(`pillars.${key}.body`)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="bg-surface bg-wash">
        <div className={cn(wrap, "py-10 sm:py-16 lg:py-24")}>
          <h2 className="text-2xl font-bold sm:text-4xl">{t("how.title")}</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            {t("how.subtitle")}
          </p>
          <ol className="hscroll mt-6 sm:mt-12 sm:grid sm:grid-cols-2 sm:gap-8 sm:overflow-visible lg:grid-cols-4">
            {steps.map((s, i) => (
              <li
                key={s}
                className="relative w-[72%] shrink-0 snap-start rounded-2xl border bg-card p-4 sm:w-auto sm:border-0 sm:bg-transparent sm:p-0"
              >
                <span
                  aria-hidden="true"
                  className="absolute start-12 top-5 hidden h-px w-[calc(100%-2rem)] bg-border lg:block rtl:rotate-180"
                  hidden={i === steps.length - 1}
                />
                <span className="relative grid size-10 place-items-center rounded-full bg-highlight font-heading text-lg font-extrabold text-highlight-foreground ring-4 ring-surface">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-lg font-bold">
                  {t(`how.${s}.title`)}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  {t(`how.${s}.body`)}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Employers & institutions */}
      {(
        [
          ["employers", Building2, "tablets"],
          ["institutions", GraduationCap, "campus"],
        ] as const
      ).map(([key, Icon, photo], index) => (
        <section
          key={key}
          id={key}
          className={cn(index === 1 && "bg-surface bg-wash")}
        >
          <div
            className={cn(
              wrap,
              "grid items-center gap-6 py-10 sm:gap-8 sm:py-16 lg:grid-cols-2 lg:gap-16 lg:py-24",
            )}
          >
            <div className={cn(index === 1 && "lg:order-2")}>
              <span className="mb-4 grid size-12 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                <Icon className="size-6" aria-hidden="true" />
              </span>
              <h2 className="text-2xl font-bold sm:text-4xl">
                {t(`${key}.title`)}
              </h2>
              <p className="mt-4 hidden max-w-xl text-muted-foreground sm:block">
                {t(`${key}.body`)}
              </p>
              <ul className="mt-6 space-y-3">
                {(["p1", "p2", "p3"] as const).map((p) => (
                  <li key={p} className="flex gap-3">
                    <Check
                      className="mt-0.5 size-5 shrink-0 text-brand-text"
                      aria-hidden="true"
                    />
                    <span>{t(`${key}.${p}`)}</span>
                  </li>
                ))}
              </ul>
              <Link
                href="/sign-in"
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "mt-8 gap-2",
                )}
              >
                {t(`${key}.cta`)}
                <ArrowRight
                  className="size-4 rtl:rotate-180"
                  aria-hidden="true"
                />
              </Link>
            </div>
            <div
              className={cn(
                "relative hidden aspect-[4/3] overflow-hidden rounded-[2rem] ring-1 shadow-soft ring-foreground/5 sm:block",
                index === 1 && "lg:order-1",
              )}
            >
              <Photo name={photo} />
              <div className="absolute inset-0 bg-gradient-to-t from-navy-900/35 via-transparent to-teal-500/10" />
            </div>
          </div>
        </section>
      ))}

      {/* Partner ecosystem */}
      <section
        aria-labelledby="eco-h"
        className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      >
        <div className="grid gap-6 rounded-3xl border bg-surface bg-wash p-6 shadow-soft md:grid-cols-[1.2fr_1fr] md:p-10">
          <div className="space-y-2">
            <h2 id="eco-h" className="text-2xl font-bold">
              {te("title")}
            </h2>
            <p className="text-muted-foreground">{te("body")}</p>
          </div>
          <ul className="grid content-center gap-3">
            <li>
              <a
                href={partnerUrl("acadexxa", "/", "landing")}
                target="_blank"
                rel="noopener"
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "min-h-11 w-full justify-start",
                )}
              >
                {te("acadexxa")}
              </a>
            </li>
            <li>
              <a
                href={partnerUrl("onevillage", "/", "landing")}
                target="_blank"
                rel="noopener"
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "min-h-11 w-full justify-start",
                )}
              >
                {te("onevillage")}
              </a>
            </li>
          </ul>
        </div>
      </section>

      {/* Get the app */}
      <section
        id="app"
        className="relative overflow-hidden bg-primary text-primary-foreground dark:bg-surface dark:text-foreground"
      >
        <div aria-hidden="true" className="absolute inset-0">
          <Photo name="classroom" sizes="100vw" className="opacity-[0.10]" />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-navy-800/90 via-navy-700/80 to-teal-800/80 dark:from-navy-900 dark:via-navy-800 dark:to-navy-900"
        />
        <div aria-hidden="true" className="bg-aurora" />
        <div
          className={cn(
            wrap,
            "relative grid items-center gap-8 py-10 sm:gap-12 sm:py-16 lg:grid-cols-2 lg:py-24",
          )}
        >
          <PhoneMockup className="order-2 hidden sm:block lg:order-1" />
          <div className="order-1 lg:order-2">
            <h2 className="text-2xl font-bold sm:text-4xl">{ta("title")}</h2>
            <p className="mt-4 max-w-xl opacity-90">{ta("subtitle")}</p>
            <ul className="mt-6 space-y-3">
              {(["f1", "f2", "f3", "f4"] as const).map((k) => (
                <li key={k} className="flex gap-3">
                  <Check
                    className="mt-0.5 size-5 shrink-0 text-highlight"
                    aria-hidden="true"
                  />
                  <span>{ta(k)}</span>
                </li>
              ))}
            </ul>
            <InstallApp className="mt-8" links={appLinks} />
          </div>
        </div>
      </section>

      {/* FAQ: managed in the admin console */}
      {faqs.length > 0 ? (
        <section
          id="faq"
          className={cn(
            wrap,
            "grid gap-5 py-10 sm:gap-8 sm:py-16 lg:grid-cols-[1fr_2fr] lg:gap-16 lg:py-24",
          )}
        >
          <h2 className="text-2xl font-bold sm:text-4xl lg:sticky lg:top-24 lg:self-start">
            {t("faq.title")}
          </h2>
          <div className="divide-y rounded-3xl border border-border/60 bg-card shadow-soft">
            {faqs.map((q) => (
              <details key={q.id} className="group p-4 sm:px-6">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                  {q.question[l]}
                  <span
                    aria-hidden="true"
                    className="text-xl text-muted-foreground transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="pt-1 pb-2 text-muted-foreground">{q.answer[l]}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {/* Final CTA over a photo */}
      <section className="relative overflow-hidden bg-primary text-primary-foreground dark:bg-surface dark:text-foreground">
        <div aria-hidden="true" className="absolute inset-0">
          <Photo name="handsOn" sizes="100vw" />
          <div className="absolute inset-0 bg-gradient-to-r from-navy-900/90 via-navy-800/80 to-teal-800/70" />
          <div className="bg-aurora" />
        </div>
        <div
          className={cn(
            wrap,
            "relative grid items-center gap-5 py-10 text-white sm:py-16 lg:grid-cols-[1fr_auto] lg:gap-16 lg:py-20",
          )}
        >
          <div>
            <h2 className="text-2xl font-bold sm:text-4xl">{t("cta.title")}</h2>
            <p className="mt-4 max-w-2xl opacity-90">{t("cta.body")}</p>
          </div>
          <Link
            href="/sign-in"
            className={cn(buttonVariants({ size: "lg" }), cta, "gap-2")}
          >
            {t("hero.ctaStart")}
            <ArrowRight className="size-5 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  );
}
