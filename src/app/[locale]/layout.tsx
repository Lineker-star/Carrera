import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { baseClientMessages } from "@/i18n/client-messages";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { ServiceWorkerRegister } from "@/components/layout/sw-register";
import Script from "next/script";
import {
  THEME_INIT_SCRIPT,
  ThemeProvider,
} from "@/components/layout/theme-provider";
import { localeDir, routing } from "@/i18n/routing";
import { isLite, LITE_COOKIE } from "@/lib/lite";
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
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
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
    title: { default: t("title"), template: "%s · Carreraa" },
    description: t("description"),
    applicationName: "Carreraa",
    appleWebApp: {
      capable: true,
      title: "Carreraa",
      statusBarStyle: "default",
    },
    formatDetection: { telephone: false },
    icons: { apple: "/icons/icon-192.png" },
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
  // set by proxy.ts; the theme init script needs it under the strict CSP
  const hdrs = await headers();
  const nonce = hdrs.get("x-nonce") ?? undefined;
  const lite = isLite(
    (await cookies()).get(LITE_COOKIE)?.value,
    hdrs.get("save-data"),
  );
  // Only the always-present client strings ship from the root; route groups add the rest (JS budget).
  const messages = baseClientMessages(
    (await getMessages()) as Record<string, unknown>,
  );

  return (
    <html
      lang={locale}
      dir={localeDir(locale)}
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      data-lite={lite ? "true" : undefined}
      className={`${inter.variable} ${jakarta.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <Script id="theme-init" strategy="beforeInteractive" nonce={nonce}>
          {THEME_INIT_SCRIPT}
        </Script>
        <ThemeProvider>
          <NextIntlClientProvider messages={messages}>
            <a
              href="#main"
              className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
            >
              {t("skipToContent")}
            </a>
            {children}
            <ServiceWorkerRegister />
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
