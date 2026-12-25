"use client";

import {
  BookOpen,
  Briefcase,
  Home,
  IdCard,
  Hammer,
  Rocket,
  Users,
  Sparkles,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export type AppNavKey =
  | "home"
  | "learn"
  | "jobs"
  | "network"
  | "gigs"
  | "hub"
  | "assistant"
  | "passport"
  | "me";

export const appNav: { key: AppNavKey; href: string; icon: LucideIcon }[] = [
  { key: "home", href: "/dashboard", icon: Home },
  { key: "learn", href: "/learn", icon: BookOpen },
  { key: "jobs", href: "/jobs", icon: Briefcase },
  { key: "network", href: "/network", icon: Users },
  { key: "gigs", href: "/gigs", icon: Hammer },
  { key: "hub", href: "/hub", icon: Rocket },
  { key: "assistant", href: "/assistant", icon: Sparkles },
  { key: "passport", href: "/passport", icon: IdCard },
  { key: "me", href: "/settings", icon: UserRound },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarNav() {
  const t = useTranslations("shell");
  const pathname = usePathname();
  return (
    <nav aria-label={t("primaryNav")}>
      <ul className="space-y-1">
        {appNav.map(({ key, href, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent",
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function BottomNav() {
  const t = useTranslations("shell");
  const pathname = usePathname();
  return (
    <nav
      aria-label={t("primaryNav")}
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/85 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-16px_rgba(0,0,0,0.35)] backdrop-blur-xl md:hidden"
    >
      <ul className="grid grid-cols-5 px-1">
        {appNav
          .filter(
            (n) => !["network", "gigs", "hub", "assistant"].includes(n.key),
          )
          .map(({ key, href, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={key}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => navigator.vibrate?.(6)}
                  className={cn(
                    "group flex min-h-16 flex-col items-center justify-center gap-1 text-[0.7rem] font-semibold transition-colors active:scale-95",
                    active ? "text-brand-text" : "text-muted-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-8 w-14 place-items-center rounded-full transition-colors",
                      active ? "bg-brand/15" : "group-active:bg-muted",
                    )}
                  >
                    <Icon
                      className={cn("size-[1.35rem]", active && "stroke-[2.4]")}
                      aria-hidden="true"
                    />
                  </span>
                  {t(key)}
                </Link>
              </li>
            );
          })}
      </ul>
    </nav>
  );
}

export type AdminNavKey =
  | "overview"
  | "users"
  | "stats"
  | "announce"
  | "flags"
  | "audit"
  | "content"
  | "orgs"
  | "courses"
  | "jobsQueue"
  | "reports"
  | "ai"
  | "payments"
  | "payouts"
  | "disputes"
  | "hubAdmin";

export const adminNav: { key: AdminNavKey; href: string }[] = [
  { key: "overview", href: "/admin" },
  { key: "stats", href: "/admin/stats" },
  { key: "users", href: "/admin/users" },
  { key: "orgs", href: "/admin/orgs" },
  { key: "courses", href: "/admin/courses" },
  { key: "jobsQueue", href: "/admin/jobs" },
  { key: "reports", href: "/admin/reports" },
  { key: "ai", href: "/admin/ai" },
  { key: "payments", href: "/admin/payments" },
  { key: "payouts", href: "/admin/payouts" },
  { key: "disputes", href: "/admin/disputes" },
  { key: "hubAdmin", href: "/admin/hub" },
  { key: "announce", href: "/admin/announcements" },
  { key: "content", href: "/admin/content" },
  { key: "flags", href: "/admin/flags" },
  { key: "audit", href: "/admin/audit" },
];

export function AdminNav() {
  const t = useTranslations("shell");
  const pathname = usePathname();
  return (
    <nav aria-label={t("adminNav")}>
      <ul className="flex gap-1 overflow-x-auto md:block md:space-y-1 md:overflow-visible">
        {adminNav.map(({ key, href }) => {
          const active =
            href === "/admin" ? pathname === href : isActive(pathname, href);
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-10 items-center rounded-lg px-3 text-sm font-medium whitespace-nowrap",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent",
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
