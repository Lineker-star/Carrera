"use client";

import {
  Briefcase,
  Building2,
  BookOpen,
  Compass,
  UserRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { hasSessionHint } from "@/lib/session-hint";
import { cn } from "@/lib/utils";

export type GuestNavLabels = {
  label: string;
  discover: string;
  jobs: string;
  courses: string;
  companies: string;
  join: string;
  account: string;
};

/**
 * Phones and tablets, public pages: the same native tab bar the signed-in app uses, so visitors
 * can browse jobs, courses and employers without ever meeting a login page. Signing in is only
 * asked for when they engage (apply, enrol, save).
 */
export function GuestTabBar({ labels }: { labels: GuestNavLabels }) {
  const pathname = usePathname();
  const [member, setMember] = useState(false);
  useEffect(() => {
    // browser-only fact, read after hydration
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMember(hasSessionHint());
  }, []);
  const tabs = [
    { href: "/discover", label: labels.discover, Icon: Compass },
    { href: "/openings", label: labels.jobs, Icon: Briefcase },
    { href: "/courses", label: labels.courses, Icon: BookOpen },
    { href: "/companies", label: labels.companies, Icon: Building2 },
    {
      href: member ? "/dashboard" : "/sign-in",
      label: member ? labels.account : labels.join,
      Icon: UserRound,
      accent: !member,
    },
  ];
  return (
    <nav
      aria-label={labels.label}
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      <ul className="grid grid-cols-5 px-1">
        {tabs.map(({ href, label, Icon, accent }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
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
                    active
                      ? "bg-brand/15"
                      : accent
                        ? "bg-highlight text-highlight-foreground"
                        : "group-active:bg-muted",
                  )}
                >
                  <Icon
                    className={cn("size-[1.35rem]", active && "stroke-[2.4]")}
                    aria-hidden="true"
                  />
                </span>
                <span className="max-w-full truncate px-0.5">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
