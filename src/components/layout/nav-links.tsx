"use client";

import {
  BookOpen,
  Briefcase,
  Home,
  IdCard,
  LayoutGrid,
  Hammer,
  Rocket,
  Users,
  Sparkles,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { MoreSheet } from "@/components/layout/more-sheet";
import { Link, usePathname } from "@/i18n/navigation";
import { tabOf } from "@/lib/mobile-route";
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

const TABS = [
  { key: "home", href: "/dashboard", icon: Home },
  { key: "jobs", href: "/jobs", icon: Briefcase },
  { key: "learn", href: "/learn", icon: BookOpen },
  { key: "network", href: "/network", icon: Users },
] as const;

/** Native-style bottom tab bar: four primary tabs + a "More" sheet. Tapping the active tab scrolls to top. */
export function BottomNav({
  unread = 0,
  messageUnread = 0,
}: {
  unread?: number;
  messageUnread?: number;
}) {
  const t = useTranslations("shell");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const current = tabOf(pathname);
  const moreBadge = unread + messageUnread;
  const itemCls = (active: boolean) =>
    cn(
      "group flex min-h-16 w-full flex-col items-center justify-center gap-1 text-[0.7rem] font-semibold transition-colors active:scale-95",
      active ? "text-brand-text" : "text-muted-foreground",
    );
  const pill = (active: boolean) =>
    cn(
      "relative grid h-8 w-14 place-items-center rounded-full transition-colors",
      active ? "bg-brand/15" : "group-active:bg-muted",
    );
  return (
    <>
      <nav
        aria-label={t("primaryNav")}
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <ul className="grid grid-cols-5 px-1">
          {TABS.map(({ key, href, icon: Icon }) => {
            const active = current === key;
            return (
              <li key={key}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  onClick={(e) => {
                    navigator.vibrate?.(6);
                    if (pathname === href) {
                      e.preventDefault();
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }
                  }}
                  className={itemCls(active)}
                >
                  <span className={pill(active)}>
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
          <li>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={open}
              onClick={() => {
                navigator.vibrate?.(6);
                setOpen(true);
              }}
              className={itemCls(current === "more")}
            >
              <span className={pill(current === "more")}>
                <LayoutGrid
                  className={cn(
                    "size-[1.35rem]",
                    current === "more" && "stroke-[2.4]",
                  )}
                  aria-hidden="true"
                />
                {moreBadge > 0 ? (
                  <span
                    aria-hidden="true"
                    className="absolute end-1.5 top-0 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-brand-foreground"
                  >
                    {moreBadge > 9 ? "9+" : moreBadge}
                  </span>
                ) : null}
              </span>
              {t("more")}
            </button>
          </li>
        </ul>
      </nav>
      <MoreSheet
        open={open}
        onOpenChange={setOpen}
        messageUnread={messageUnread}
        unread={unread}
      />
    </>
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
  | "partners"
  | "reports"
  | "ai"
  | "payments"
  | "payouts"
  | "disputes"
  | "hubAdmin"
  | "live"
  | "support";

export type AdminNavGroup = "main" | "people" | "content" | "money" | "system";

export const adminNav: {
  key: AdminNavKey;
  href: string;
  group: AdminNavGroup;
}[] = [
  { key: "overview", href: "/admin", group: "main" },
  { key: "stats", href: "/admin/stats", group: "main" },
  { key: "users", href: "/admin/users", group: "people" },
  { key: "orgs", href: "/admin/orgs", group: "people" },
  { key: "reports", href: "/admin/reports", group: "people" },
  { key: "support", href: "/admin/support", group: "people" },
  { key: "live", href: "/admin/live", group: "content" },
  { key: "jobsQueue", href: "/admin/jobs", group: "content" },
  { key: "courses", href: "/admin/courses", group: "content" },
  { key: "partners", href: "/admin/partners", group: "content" },
  { key: "hubAdmin", href: "/admin/hub", group: "content" },
  { key: "announce", href: "/admin/announcements", group: "content" },
  { key: "content", href: "/admin/content", group: "content" },
  { key: "payments", href: "/admin/payments", group: "money" },
  { key: "payouts", href: "/admin/payouts", group: "money" },
  { key: "disputes", href: "/admin/disputes", group: "money" },
  { key: "ai", href: "/admin/ai", group: "system" },
  { key: "flags", href: "/admin/flags", group: "system" },
  { key: "audit", href: "/admin/audit", group: "system" },
];

const GROUP_ORDER: AdminNavGroup[] = [
  "main",
  "people",
  "content",
  "money",
  "system",
];

export function AdminNav() {
  const t = useTranslations("shell");
  const pathname = usePathname();
  const ref = useRef<HTMLUListElement>(null);
  // keep the current section visible in the swipe rail on phones
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>("[aria-current=page]");
    el?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [pathname]);
  const link = (key: AdminNavKey, href: string) => {
    const active =
      href === "/admin" ? pathname === href : isActive(pathname, href);
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-11 items-center rounded-lg px-3 text-sm font-medium whitespace-nowrap md:min-h-10",
          active
            ? "bg-sidebar-primary text-sidebar-primary-foreground"
            : "text-sidebar-foreground hover:bg-sidebar-accent",
        )}
      >
        {t(key)}
      </Link>
    );
  };
  return (
    <nav aria-label={t("adminNav")}>
      <ul
        ref={ref}
        className="-mx-4 no-scrollbar flex gap-1 overflow-x-auto px-4 pb-1 md:hidden"
      >
        {adminNav.map(({ key, href }) => (
          <li key={key} className="shrink-0">
            {link(key, href)}
          </li>
        ))}
      </ul>
      <div className="hidden space-y-4 md:block">
        {GROUP_ORDER.map((g) => (
          <div key={g}>
            {g === "main" ? null : (
              <p className="mb-1 px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {t(`adminGroups.${g}`)}
              </p>
            )}
            <ul className="space-y-0.5">
              {adminNav
                .filter((n) => n.group === g)
                .map(({ key, href }) => (
                  <li key={key}>{link(key, href)}</li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
