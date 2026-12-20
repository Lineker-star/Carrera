import { setRequestLocale } from "next-intl/server";
import { AppShell } from "@/components/layout/app-shell";
import { requireOnboardedUser } from "@/server/auth/guards";
import { listMyOrgs } from "@/server/queries/orgs";

export default async function OrgGroupLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { user } = await requireOnboardedUser();
  const orgs = await listMyOrgs(user.id);
  return (
    <AppShell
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
