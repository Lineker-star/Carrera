import { defineRouting } from "next-intl/routing";

/**
 * fr and en are complete. pt and ar are beta: they ship the core namespaces and
 * fall back to English for the rest (see src/i18n/request.ts and docs/DECISIONS.md D-091).
 */
export const FULL_LOCALES = ["fr", "en"] as const;
export const BETA_LOCALES = ["pt", "ar"] as const;
export const RTL_LOCALES: readonly string[] = ["ar"];

export const routing = defineRouting({
  locales: ["fr", "en", "pt", "ar"],
  defaultLocale: "fr",
});

export type Locale = (typeof routing.locales)[number];

export const localeDir = (locale: string): "rtl" | "ltr" =>
  RTL_LOCALES.includes(locale) ? "rtl" : "ltr";
