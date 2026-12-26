import { Search } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { Toaster } from "@/components/ui/sonner";
import { Link } from "@/i18n/navigation";
import { InstallBanner } from "./install-banner";
import { OnlineStatus } from "./online-status";
import { MessagesLink } from "./messages-link";
import { NotificationBell } from "./notification-bell";
import { RouteProgress } from "./route-progress";
import { AutoHideHeader } from "./auto-hide-header";
import { MobileBar } from "./mobile-bar";
import { AppBadge } from "./app-badge";
import { PushPrompt } from "./push-prompt";
import { publicEnv } from "@/lib/env";
import { PullToRefresh } from "./pull-to-refresh";
import { OrgSwitcher, type SwitcherOrg } from "./org-switcher";
import { LanguageSwitcher } from "./language-switcher";
import { BottomNav, SidebarNav } from "./nav-links";
import { ThemeToggle } from "./theme-toggle";

/**
 * Signed-in app shell: top bar + desktop sidebar + mobile bottom nav.
 * The org switcher swaps between the personal and organisation contexts.
 */
export async function AppShell({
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
  const t = await getTranslations("shell");
  const vapid = publicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-e bg-sidebar p-4 lg:flex">
        <Link href="/dashboard" aria-label="Carreraa">
          <Logo />
        </Link>
        <OrgSwitcher orgs={orgs} />
        <SidebarNav />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <AutoHideHeader className="sticky top-0 z-30 flex min-h-14 items-center gap-2 border-b bg-background/85 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
          <MobileBar
            extra={
              orgs.length > 0 ? (
                <div className="ms-1 w-28 min-w-0">
                  <OrgSwitcher orgs={orgs} />
                </div>
              ) : null
            }
          />
          <div className="ms-auto flex items-center gap-2">
            <Link
              href="/search"
              aria-label={t("search")}
              className="hidden size-11 items-center justify-center rounded-lg hover:bg-muted lg:inline-flex"
            >
              <Search className="size-5" aria-hidden="true" />
            </Link>
            <MessagesLink unread={messageUnread} userId={userId} />
            <NotificationBell unread={unread} userId={userId} locale={locale} />
            <LanguageSwitcher className="hidden lg:flex" />
            <span className="hidden lg:inline-flex">
              <ThemeToggle />
            </span>
          </div>
        </AutoHideHeader>
        <OnlineStatus />
        <main
          id="main"
          className="page-enter w-full max-w-[96rem] flex-1 p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:p-8 md:pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-8 xl:px-10"
        >
          {children}
        </main>
      </div>
      <RouteProgress />
      <PullToRefresh />
      <InstallBanner />
      {vapid ? <PushPrompt publicKey={vapid} /> : null}
      <AppBadge count={unread + messageUnread} />
      <BottomNav unread={unread} messageUnread={messageUnread} />
      <Toaster />
    </div>
  );
}
