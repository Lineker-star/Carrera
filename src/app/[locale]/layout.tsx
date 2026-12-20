import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { routing } from "@/i18n/routing";
import { publicSiteUrl } from "@/lib/site";
import "../globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#112D4E" },
    { media: "(prefers-color-scheme: dark)", color: "#071327" },
  ],
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    metadataBase: new URL(publicSiteUrl()),
    title: { default: t("title"), template: "%s · Carrera" },
    description: t("description"),
    applicationName: "Carrera",
    alternates: {
      languages: Object.fromEntries(routing.locales.map((l) => [l, `/${l}`])),
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("common");
  // Only ship the namespaces used by client components (JS budget).
  const all = await getMessages();
  const messages = {
    nav: all.nav,
    shell: all.shell,
    brand: all.brand,
    auth: all.auth,
    settings: all.settings,
    errors: all.errors,
    onboarding: all.onboarding,
    org: all.org,
    // the KPI dashboard and audit viewer are server-rendered
    admin: Object.fromEntries(
      Object.entries(all.admin as Record<string, unknown>).filter(
        ([k]) => !["dashboard", "audit"].includes(k),
      ),
    ),
    // catalog/card/learn strings are only used by server components
    academy: Object.fromEntries(
      Object.entries(all.academy as Record<string, unknown>).filter(
        ([k]) => !["card", "catalog", "learn"].includes(k),
      ),
    ),
    notifications: all.notifications,
    messages: all.messages,
    // admin dashboard strings are server-rendered
    assistant: Object.fromEntries(
      Object.entries(all.assistant as Record<string, unknown>).filter(
        ([k]) => k !== "admin",
      ),
    ),
    // only the checkout, order status, payout and finance forms run on the client
    payments: Object.fromEntries(
      Object.entries(all.payments as Record<string, unknown>).filter(
        ([k]) => !["orders", "plus", "billing", "featured"].includes(k),
      ),
    ),
    // job search/detail/org pages are server-rendered
    jobs: Object.fromEntries(
      Object.entries(all.jobs as Record<string, unknown>).filter(
        ([k]) => !["search", "detail", "org"].includes(k),
      ),
    ),
    // public/verify pages are server-rendered, so their strings stay out of the client bundle
    passport: Object.fromEntries(
      Object.entries(all.passport as Record<string, unknown>).filter(
        ([k]) => k !== "public" && k !== "verify",
      ),
    ),
  };

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${jakarta.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <NextIntlClientProvider messages={messages}>
            <a
              href="#main"
              className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
            >
              {t("skipToContent")}
            </a>
            {children}
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
