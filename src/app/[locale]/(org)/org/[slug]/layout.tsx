import { Building2 } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { VerifiedBadge } from "@/components/brand/verified-badge";
import { OrgTabs } from "@/features/orgs/org-tabs";
import { requireUser } from "@/server/auth/guards";
import { getOrgContext } from "@/server/queries/orgs";

export default async function OrgLayout({
  children,
  params,
}: LayoutProps<"/[locale]/org/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const user = await requireUser(`/org/${slug}`);
  const { org, role } = await getOrgContext(slug, user.id);
  const t = await getTranslations("org");
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-3">
        <span className="grid size-12 place-items-center rounded-xl bg-secondary text-secondary-foreground">
          <Building2 className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold">{org.name}</h1>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>{t(`types.${org.type}`)}</span>
            <span aria-hidden="true">·</span>
            <span>{t(`roles.${role}`)}</span>
            {org.verification === "verified" ? <VerifiedBadge /> : null}
          </p>
        </div>
      </header>
      <OrgTabs slug={slug} canSettings={role === "owner" || role === "admin"} />
      {children}
    </div>
  );
}
