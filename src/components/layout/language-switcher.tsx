"use client";

import { Check, Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { BETA_LOCALES, routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";

const NAMES: Record<string, string> = {
  fr: "Français",
  en: "English",
  pt: "Português",
  ar: "العربية",
};

const isBeta = (l: string) => (BETA_LOCALES as readonly string[]).includes(l);

/**
 * Language pills. With `collapse`, screens under 640px get a compact menu
 * instead (four pills do not fit next to the logo on a 360px phone).
 */
export function LanguageSwitcher({
  className,
  collapse = false,
}: {
  className?: string;
  collapse?: boolean;
}) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  return (
    <nav
      aria-label={t("language")}
      className={cn("flex items-center", className)}
    >
      <ul
        className={cn(
          "items-center rounded-full border p-0.5 text-sm font-medium",
          collapse ? "hidden sm:flex" : "flex",
        )}
      >
        {routing.locales.map((l) => (
          <li key={l}>
            <Link
              href={pathname}
              locale={l}
              lang={l}
              hrefLang={l}
              title={isBeta(l) ? t("betaLanguage") : undefined}
              aria-current={l === locale ? "true" : undefined}
              className={cn(
                "inline-flex min-h-8 min-w-9 items-center justify-center rounded-full px-2 uppercase",
                l === locale
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {l}
            </Link>
          </li>
        ))}
      </ul>
      {collapse ? (
        <details className="group relative sm:hidden">
          <summary
            aria-label={`${locale.toUpperCase()} (${NAMES[locale] ?? locale}) - ${t("language")}`}
            className="flex min-h-9 cursor-pointer list-none items-center gap-1 rounded-full border px-2.5 text-sm font-medium uppercase hover:bg-accent [&::-webkit-details-marker]:hidden"
          >
            <Globe className="size-4" aria-hidden="true" />
            {locale}
          </summary>
          <ul className="absolute end-0 top-11 z-50 w-44 rounded-xl border bg-popover p-1.5 shadow-lg">
            {routing.locales.map((l) => (
              <li key={l}>
                <Link
                  href={pathname}
                  locale={l}
                  lang={l}
                  hrefLang={l}
                  aria-current={l === locale ? "true" : undefined}
                  className="flex min-h-11 items-center justify-between gap-2 rounded-md px-3 text-sm hover:bg-accent"
                >
                  <span>{NAMES[l]}</span>
                  {l === locale ? (
                    <Check className="size-4" aria-hidden="true" />
                  ) : isBeta(l) ? (
                    <span className="text-xs text-muted-foreground">beta</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </nav>
  );
}
