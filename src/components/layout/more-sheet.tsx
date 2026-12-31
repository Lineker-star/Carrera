"use client";

import {
  Bell,
  BookCheck,
  Hammer,
  IdCard,
  LifeBuoy,
  MessageCircle,
  Moon,
  Rocket,
  Search,
  Settings,
  Sparkles,
  Sun,
  Crown,
  type LucideIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useTheme } from "@/components/layout/theme-provider";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";

type Tile = {
  href: string;
  key: string;
  Icon: LucideIcon;
  badge?: number;
};

/** Native-style "More" bottom sheet: every area of the app as an icon grid, plus language and theme. */
export function MoreSheet({
  trigger,
  open,
  onOpenChange,
  messageUnread,
  unread,
}: {
  trigger?: ReactNode;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  messageUnread: number;
  unread: number;
}) {
  const t = useTranslations("shell");
  const n = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const tiles: Tile[] = [
    { href: "/passport", key: "passport", Icon: IdCard },
    {
      href: "/messages",
      key: "messages",
      Icon: MessageCircle,
      badge: messageUnread,
    },
    { href: "/notifications", key: "notifications", Icon: Bell, badge: unread },
    { href: "/assistant", key: "assistant", Icon: Sparkles },
    { href: "/applications", key: "applications", Icon: BookCheck },
    { href: "/gigs", key: "gigs", Icon: Hammer },
    { href: "/hub", key: "hub", Icon: Rocket },
    { href: "/search", key: "search", Icon: Search },
    { href: "/plus", key: "plus", Icon: Crown },
    { href: "/help", key: "help", Icon: LifeBuoy },
    { href: "/settings", key: "me", Icon: Settings },
  ];
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {trigger}
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="mx-auto max-h-[85dvh] w-full gap-3 rounded-t-3xl px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:max-w-xl"
      >
        <span
          aria-hidden="true"
          className="mx-auto h-1.5 w-10 rounded-full bg-muted-foreground/30"
        />
        <SheetTitle className="sr-only">{t("more")}</SheetTitle>
        <SheetDescription className="sr-only">{t("moreHint")}</SheetDescription>
        <ul className="grid grid-cols-4 gap-1 overflow-y-auto sm:grid-cols-5">
          {tiles.map(({ href, key, Icon, badge }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={key}>
                <Link
                  href={href}
                  onClick={() => {
                    navigator.vibrate?.(6);
                    onOpenChange(false);
                  }}
                  aria-current={active ? "page" : undefined}
                  className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl p-1 text-center text-[0.7rem] font-medium active:bg-muted"
                >
                  <span
                    className={cn(
                      "relative grid size-12 place-items-center rounded-2xl",
                      active
                        ? "bg-brand/15 text-brand-text"
                        : "bg-muted text-foreground",
                    )}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                    {badge && badge > 0 ? (
                      <span
                        aria-hidden="true"
                        className="absolute -end-1 -top-1 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-brand-foreground"
                      >
                        {badge > 9 ? "9+" : badge}
                      </span>
                    ) : null}
                  </span>
                  <span className="line-clamp-1">{t(key)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-2 border-t pt-3">
          <div
            role="group"
            aria-label={n("language")}
            className="flex flex-1 gap-1 rounded-full bg-muted p-1"
          >
            {routing.locales.map((l) => (
              <Link
                key={l}
                href={pathname}
                locale={l}
                lang={l}
                aria-current={l === locale ? "true" : undefined}
                onClick={() => onOpenChange(false)}
                className={cn(
                  "grid min-h-10 flex-1 place-items-center rounded-full text-sm font-semibold",
                  l === locale
                    ? "bg-background shadow-sm"
                    : "text-muted-foreground",
                )}
              >
                {l.toUpperCase()}
              </Link>
            ))}
          </div>
          <button
            type="button"
            aria-label={n("theme")}
            onClick={() => {
              setTheme(resolvedTheme === "dark" ? "light" : "dark");
            }}
            className="grid size-12 place-items-center rounded-full bg-muted"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="size-5" aria-hidden="true" />
            ) : (
              <Moon className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
