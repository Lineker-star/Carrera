"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { key: "resources", href: "/hub" },
  { key: "funding", href: "/hub/funding" },
  { key: "startups", href: "/hub/startups" },
  { key: "cofounders", href: "/hub/cofounders" },
  { key: "investors", href: "/hub/investors" },
  { key: "intros", href: "/hub/intros" },
] as const;

export function HubNav() {
  const t = useTranslations("hub.nav");
  const pathname = usePathname();
  return (
    <nav aria-label={t("label")} className="-mx-1 overflow-x-auto">
      <ul className="flex gap-1 px-1">
        {ITEMS.map(({ key, href }) => {
          const active =
            href === "/hub"
              ? pathname === href || pathname.startsWith("/hub/resources")
              : pathname.startsWith(href);
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center rounded-lg px-3 text-sm font-medium whitespace-nowrap",
                  active
                    ? "bg-brand text-brand-foreground"
                    : "text-muted-foreground hover:bg-muted",
                )}
              >
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
