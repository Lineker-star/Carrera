"use client";

import { Hammer, Menu, Rocket, Search, Sparkles, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "@/components/layout/theme-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

/** Small-screen overflow menu: community areas, language and theme (keeps the top bar within 360px). */
export function MobileMenu() {
  const t = useTranslations("shell");
  const n = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const areas = [
    { href: "/search", label: t("search"), Icon: Search },
    { href: "/assistant", label: t("assistant"), Icon: Sparkles },
    { href: "/network", label: t("network"), Icon: Users },
    { href: "/gigs", label: t("gigs"), Icon: Hammer },
    { href: "/hub", label: t("hub"), Icon: Rocket },
  ] as const;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("more")}
        className="inline-flex size-11 items-center justify-center rounded-lg hover:bg-muted md:hidden"
      >
        <Menu className="size-5" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        {areas.map(({ href, label, Icon }) => (
          <DropdownMenuItem key={href} asChild className="min-h-11">
            <Link href={href}>
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{n("language")}</DropdownMenuLabel>
        {routing.locales.map((l) => (
          <DropdownMenuItem key={l} asChild className="min-h-11">
            <Link
              href={pathname}
              locale={l}
              lang={l}
              aria-current={l === locale ? "true" : undefined}
              className={l === locale ? "font-semibold" : undefined}
            >
              {l.toUpperCase()}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="min-h-11"
          onSelect={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        >
          {n("theme")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
