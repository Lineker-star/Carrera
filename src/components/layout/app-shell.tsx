import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { Toaster } from "@/components/ui/sonner";
import { Hammer, Rocket, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { MessagesLink } from "./messages-link";
import { NotificationBell } from "./notification-bell";
import { OrgSwitcher, type SwitcherOrg } from "./org-switcher";
import { LanguageSwitcher } from "./language-switcher";
import { BottomNav, SidebarNav } from "./nav-links";
import { ThemeToggle } from "./theme-toggle";

/**
 * Signed-in app shell: top bar + desktop sidebar + mobile bottom nav.
 * The org switcher swaps between the personal and organisation contexts.
 */
export function AppShell({
  children,
  orgs,
  unread = 0,
  messageUnread = 0,
  userId,
  locale,
}: {
  children: ReactNode;
  orgs: SwitcherOrg[];
  unread?: number;
  messageUnread?: number;
  userId: string;
  locale: "fr" | "en";
}) {
  const t = useTranslations("shell");
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-e bg-sidebar p-4 md:flex">
        <Link href="/dashboard" aria-label="Carrera">
          <Logo />
        </Link>
        <OrgSwitcher orgs={orgs} />
        <SidebarNav />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur">
          <Link href="/dashboard" aria-label="Carrera" className="md:hidden">
            <Logo size={28} />
          </Link>
          <div className="ms-2 w-40 md:hidden">
            <OrgSwitcher orgs={orgs} />
          </div>
          <div className="ms-auto flex items-center gap-2">
            <Link
              href="/network"
              aria-label={t("network")}
              className="inline-flex size-11 items-center justify-center rounded-lg hover:bg-muted md:hidden"
            >
              <Users className="size-5" aria-hidden="true" />
            </Link>
            <Link
              href="/gigs"
              aria-label={t("gigs")}
              className="inline-flex size-11 items-center justify-center rounded-lg hover:bg-muted md:hidden"
            >
              <Hammer className="size-5" aria-hidden="true" />
            </Link>
            <Link
              href="/hub"
              aria-label={t("hub")}
              className="inline-flex size-11 items-center justify-center rounded-lg hover:bg-muted md:hidden"
            >
              <Rocket className="size-5" aria-hidden="true" />
            </Link>
            <MessagesLink unread={messageUnread} userId={userId} />
            <NotificationBell unread={unread} userId={userId} locale={locale} />
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </header>
        <main
          id="main"
          className="mx-auto w-full max-w-5xl flex-1 p-4 pb-24 md:p-8 md:pb-8"
        >
          {children}
        </main>
      </div>
      <BottomNav />
      <Toaster />
    </div>
  );
}
