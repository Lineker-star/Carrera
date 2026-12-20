"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { BETA_LOCALES, routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  return (
    <nav
      aria-label={t("language")}
      className={cn("flex items-center", className)}
    >
      <ul className="flex items-center rounded-full border p-0.5 text-sm font-medium">
        {routing.locales.map((l) => (
          <li key={l}>
            <Link
              href={pathname}
              locale={l}
              lang={l}
              hrefLang={l}
              title={
                (BETA_LOCALES as readonly string[]).includes(l)
                  ? t("betaLanguage")
                  : undefined
              }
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
    </nav>
  );
}
