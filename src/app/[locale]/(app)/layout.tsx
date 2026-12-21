import { ClientMessages } from "@/i18n/client-messages-provider";
import { setRequestLocale } from "next-intl/server";
import { AppShell } from "@/components/layout/app-shell";
import { SiteBanners } from "@/components/layout/site-banners";
import { requireOnboardedUser } from "@/server/auth/guards";
import { countUnreadNotifications } from "@/server/queries/jobs";
import { unreadMessageCount } from "@/server/queries/messages";
import { listMyOrgs } from "@/server/queries/orgs";

export default async function AppLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  // Defence in depth: proxy.ts redirects first, this re-verifies with getUser().
  const { user } = await requireOnboardedUser();
  const [orgs, unread, messages] = await Promise.all([
    listMyOrgs(user.id),
    countUnreadNotifications(user.id),
    unreadMessageCount(),
  ]);
  return (
    <ClientMessages full>
      <AppShell
        unread={unread}
        messageUnread={messages}
        userId={user.id}
        locale={locale === "en" ? "en" : "fr"}
        orgs={orgs.map((o) => ({
          id: o.id,
          name: o.name,
          slug: o.slug,
          verified: o.verification === "verified",
        }))}
      >
        <SiteBanners />
        {children}
      </AppShell>
    </ClientMessages>
  );
}
