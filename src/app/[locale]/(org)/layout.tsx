import { setRequestLocale } from "next-intl/server";
import { AppShell } from "@/components/layout/app-shell";
import { requireOnboardedUser } from "@/server/auth/guards";
import { countUnreadNotifications } from "@/server/queries/jobs";
import { listMyOrgs } from "@/server/queries/orgs";

export default async function OrgGroupLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { user } = await requireOnboardedUser();
  const [orgs, unread] = await Promise.all([
    listMyOrgs(user.id),
    countUnreadNotifications(user.id),
  ]);
  return (
    <AppShell
      unread={unread}
      userId={user.id}
      locale={locale === "en" ? "en" : "fr"}
      orgs={orgs.map((o) => ({
        id: o.id,
        name: o.name,
        slug: o.slug,
        verified: o.verification === "verified",
      }))}
    >
      {children}
    </AppShell>
  );
}
