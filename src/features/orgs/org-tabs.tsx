"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export function OrgTabs({
  slug,
  canSettings,
}: {
  slug: string;
  canSettings: boolean;
}) {
  const t = useTranslations("org.tabs");
  const pathname = usePathname();
  const tabs = [
    { key: "dashboard", href: `/org/${slug}` },
    { key: "members", href: `/org/${slug}/members` },
    { key: "jobs", href: `/org/${slug}/jobs` },
    { key: "talent", href: `/org/${slug}/talent` },
    { key: "cohorts", href: `/org/${slug}/cohorts` },
    ...(canSettings
      ? [
          { key: "billing", href: `/org/${slug}/billing` },
          { key: "settings", href: `/org/${slug}/settings` },
        ]
      : []),
  ];
  return (
    <nav aria-label={t("label")} className="-mx-1 overflow-x-auto">
      <ul className="flex gap-1 border-b px-1">
        {tabs.map((tab) => {
          const active =
            pathname === tab.href ||
            (tab.key !== "dashboard" && pathname.startsWith(tab.href + "/"));
          return (
            <li key={tab.key}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium whitespace-nowrap",
                  active
                    ? "border-brand text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {t(tab.key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
