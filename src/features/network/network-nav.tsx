"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { key: "feed", href: "/network" },
  { key: "people", href: "/network/people" },
  { key: "groups", href: "/network/groups" },
  { key: "events", href: "/network/events" },
  { key: "questions", href: "/network/questions" },
  { key: "mentors", href: "/network/mentors" },
] as const;

export function NetworkNav() {
  const t = useTranslations("network.nav");
  const pathname = usePathname();
  return (
    <nav aria-label={t("label")} className="-mx-1 overflow-x-auto">
      <ul className="flex gap-1 px-1">
        {ITEMS.map(({ key, href }) => {
          const active =
            href === "/network" ? pathname === href : pathname.startsWith(href);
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
