import { ShieldAlert, ShieldCheck, Users } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { StatCard } from "@/components/brand/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { requireUser } from "@/server/auth/guards";
import {
  getLatestVerification,
  getOrgContext,
  listMembers,
} from "@/server/queries/orgs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/org/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: slug };
}

export default async function OrgDashboard({
  params,
}: PageProps<"/[locale]/org/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const user = await requireUser(`/org/${slug}`);
  const { org, role } = await getOrgContext(slug, user.id);
  const t = await getTranslations("org.dashboard");
  const [members, verification] = await Promise.all([
    listMembers(org.id),
    getLatestVerification(org.id),
  ]);
  const canManage = role === "owner" || role === "admin";

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label={t("members")}
          value={String(members.length)}
          icon={Users}
        />
        <StatCard
          label={t("verification")}
          value={t(`status.${org.verification}`)}
          icon={org.verification === "verified" ? ShieldCheck : ShieldAlert}
        />
      </div>

      {org.verification !== "verified" ? (
        <section className="space-y-3 rounded-xl border bg-card p-5">
          <h2 className="text-lg font-semibold">{t("whyVerify.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("whyVerify.body")}</p>
          {org.verification === "rejected" && verification?.notes ? (
            <p
              role="status"
              className="rounded-md bg-destructive/10 p-3 text-sm"
            >
              <strong>{t("rejectedNotes")}</strong> {verification.notes}
            </p>
          ) : null}
          {canManage && org.verification !== "pending" ? (
            <Link
              href={`/org/${slug}/settings`}
              className={cn(buttonVariants())}
            >
              {t("startVerification")}
            </Link>
          ) : null}
          {org.verification === "pending" ? (
            <p className="text-sm font-medium">{t("pendingNote")}</p>
          ) : null}
        </section>
      ) : null}

      <section className="space-y-2 rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold">{t("next.title")}</h2>
        <p className="text-sm text-muted-foreground">{t("next.body")}</p>
      </section>
    </div>
  );
}
