import {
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
import { PhoneMockup } from "@/components/brand/phone-mockup";
import { InstallApp } from "@/features/app/install-app";
import { StandaloneRedirect } from "@/features/app/standalone-redirect";
import { publicEnv } from "@/lib/env";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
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
    openGraph: { title: t("title"), description: t("description") },
  };
}

const pillars: {
  key: "learn" | "prove" | "work" | "grow";
  icon: LucideIcon;
}[] = [
  { key: "learn", icon: BookOpen },
  { key: "prove", icon: ShieldCheck },
  { key: "work", icon: BriefcaseBusiness },
  { key: "grow", icon: TrendingUp },
];

const steps = ["s1", "s2", "s3", "s4"] as const;

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, ta, faqs] = await Promise.all([
    getTranslations("home"),
    getTranslations("app"),
    listPublicFaqs(),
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
      {/* Hero */}
      <section className="relative overflow-hidden bg-primary text-primary-foreground dark:bg-surface dark:text-foreground">
        <Pattern className="opacity-[0.06]" />
        <div aria-hidden="true" className="absolute inset-0 bg-hero-glow" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.2fr_1fr] lg:px-8 lg:py-28">
          <div>
            <p className="mb-4 inline-block rounded-full bg-highlight px-3 py-1 text-xs font-semibold text-highlight-foreground">
              {t("hero.eyebrow")}
            </p>
            <h1 className="max-w-3xl text-[2rem] leading-tight font-extrabold text-balance sm:text-5xl lg:text-6xl">
              {t("hero.title")}
            </h1>
            <p className="mt-5 max-w-2xl text-lg opacity-90">
              {t("hero.body")}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/sign-in"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-12 bg-highlight px-6 text-base text-highlight-foreground hover:bg-highlight/90",
                )}
              >
                {t("hero.ctaStart")}
              </Link>
              <Link
                href="/#app"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-12 border-current bg-transparent px-6 text-base text-current hover:bg-white/10 hover:text-current",
                )}
              >
                {t("hero.ctaApp")}
              </Link>
            </div>
            <p className="mt-6 text-sm opacity-80">{t("hero.note")}</p>
          </div>
          <PhoneMockup className="hidden lg:block" />
        </div>
      </section>

      {/* Four pillars */}
      <section
        id="pillars"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
      >
        <h2 className="max-w-2xl text-2xl font-bold sm:text-4xl">
          {t("pillars.title")}
        </h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          {t("pillars.subtitle")}
        </p>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map(({ key, icon: Icon }) => (
            <li key={key} className="rounded-xl border bg-card p-6">
              <span className="grid size-11 place-items-center rounded-lg bg-secondary text-secondary-foreground">
                <Icon className="size-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-xl font-bold">
                {t(`pillars.${key}.title`)}
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {t(`pillars.${key}.body`)}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section id="how" className="border-y bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <h2 className="text-2xl font-bold sm:text-4xl">{t("how.title")}</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            {t("how.subtitle")}
          </p>
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s} className="relative">
                <span className="grid size-10 place-items-center rounded-full bg-highlight font-heading text-lg font-extrabold text-highlight-foreground">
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
          ["employers", Building2],
          ["institutions", GraduationCap],
        ] as const
      ).map(([key, Icon], index) => (
        <section
          key={key}
          id={key}
          className={cn(index === 1 && "border-t bg-surface")}
        >
          <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:py-20">
            <div className={cn(index === 1 && "lg:order-2")}>
              <h2 className="text-2xl font-bold sm:text-4xl">
                {t(`${key}.title`)}
              </h2>
              <p className="mt-4 text-muted-foreground">{t(`${key}.body`)}</p>
              <Link
                href="/#how"
                className={cn(buttonVariants({ variant: "outline" }), "mt-6")}
              >
                {t(`${key}.cta`)}
              </Link>
            </div>
            <div className="relative overflow-hidden rounded-2xl border bg-card p-6">
              <Pattern />
              <Icon
                className="relative mb-4 size-10 text-brand-text"
                aria-hidden="true"
              />
              <ul className="relative space-y-3">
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
            </div>
          </div>
        </section>
      ))}

      {/* Get the app */}
      <section
        id="app"
        className="relative overflow-hidden bg-primary text-primary-foreground dark:bg-surface dark:text-foreground"
      >
        <Pattern className="opacity-[0.06]" />
        <div aria-hidden="true" className="absolute inset-0 bg-hero-glow" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-20">
          <PhoneMockup className="order-2 lg:order-1" />
          <div className="order-1 lg:order-2">
            <h2 className="text-3xl font-bold sm:text-4xl">{ta("title")}</h2>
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

      {/* Testimonials: intentionally absent until real, consented content exists. */}

      {/* FAQ: managed in the admin console */}
      {faqs.length > 0 ? (
        <section
          id="faq"
          className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_2fr] lg:gap-16 lg:px-8 lg:py-20"
        >
          <h2 className="text-2xl font-bold sm:text-4xl lg:sticky lg:top-24 lg:self-start">
            {t("faq.title")}
          </h2>
          <div className="divide-y rounded-xl border bg-card">
            {faqs.map((q) => (
              <details key={q.id} className="group p-4">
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

      {/* Final CTA */}
      <section className="relative overflow-hidden bg-primary text-primary-foreground dark:bg-surface dark:text-foreground">
        <Pattern className="opacity-[0.06]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-6 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_auto] lg:gap-16 lg:px-8">
          <div>
            <h2 className="text-2xl font-bold sm:text-4xl">{t("cta.title")}</h2>
            <p className="mt-4 max-w-2xl opacity-90">{t("cta.body")}</p>
          </div>
          <Link
            href="/sign-in"
            className={cn(
              buttonVariants({ size: "lg" }),
              "h-12 bg-highlight px-6 text-base text-highlight-foreground hover:bg-highlight/90",
            )}
          >
            {t("cta.button")}
          </Link>
        </div>
      </section>
    </>
  );
}
