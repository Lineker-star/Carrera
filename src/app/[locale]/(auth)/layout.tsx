import { ClientMessages } from "@/i18n/client-messages-provider";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Logo } from "@/components/brand/logo";
import { Photo } from "@/components/brand/photo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Link } from "@/i18n/navigation";

export default async function AuthLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("common");
  return (
    <ClientMessages
      ns={["auth", "onboarding", "org", "academy.cohorts", "staff"]}
    >
      <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="relative flex min-h-dvh flex-col bg-surface bg-wash">
          <header className="relative flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8">
            <Link href="/" aria-label="Carreraa">
              <Logo />
            </Link>
            <div className="flex items-center gap-2">
              <LanguageSwitcher collapse />
              <ThemeToggle />
            </div>
          </header>
          <main
            id="main"
            className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center p-4 pb-16 sm:px-8 lg:max-w-lg"
          >
            <div className="rounded-3xl border border-border/60 bg-card p-6 shadow-soft sm:p-8">
              {children}
            </div>
          </main>
        </div>
        <aside
          aria-hidden="true"
          className="relative hidden overflow-hidden bg-primary lg:block"
        >
          <Photo name="mentoring" priority sizes="55vw" />
          <div className="absolute inset-0 bg-gradient-to-t from-navy-900/90 via-navy-900/25 to-teal-500/10" />
          <div className="bg-aurora" />
          <div className="absolute inset-x-0 bottom-0 p-10 text-white">
            <p className="max-w-md font-heading text-3xl leading-tight font-extrabold text-balance">
              {t("slogan")}
            </p>
          </div>
        </aside>
      </div>
    </ClientMessages>
  );
}
