import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { OrgLogo } from "@/components/brand/org-logo";
import { OrgLogoUpload } from "@/features/orgs/logo-upload";
import { OrgSettingsForm, VerificationUpload } from "@/features/orgs/org-forms";
import { requireUser } from "@/server/auth/guards";
import { getLatestVerification, getOrgContext } from "@/server/queries/orgs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/org/[slug]/settings">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "org.settings" });
  return { title: t("title") };
}

export default async function OrgSettingsPage({
  params,
}: PageProps<"/[locale]/org/[slug]/settings">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const user = await requireUser(`/org/${slug}/settings`);
  const { org, role } = await getOrgContext(slug, user.id);
  if (role !== "owner" && role !== "admin") notFound();
  const [t, v, latest] = await Promise.all([
    getTranslations("org.settings"),
    getTranslations("org.verification"),
    getLatestVerification(org.id),
  ]);

  return (
    <div className="space-y-8">
      <section
        aria-labelledby="details-h"
        className="space-y-4 rounded-xl border bg-card p-5"
      >
        <h2 id="details-h" className="text-lg font-semibold">
          {t("title")}
        </h2>
        <div className="flex items-center gap-4">
          <OrgLogo path={org.logo_path} size={64} />
          <OrgLogoUpload orgId={org.id} hasLogo={Boolean(org.logo_path)} />
        </div>
        <OrgSettingsForm
          orgId={org.id}
          canEdit
          defaults={{
            name: org.name,
            description: org.description ?? "",
            website: org.website ?? "",
            email: org.email ?? "",
            phone: org.phone ?? "",
            city: org.city ?? "",
            address: org.address ?? "",
            industry: org.industry ?? "",
            size_range: (org.size_range ?? "") as "",
            registration_number: org.registration_number ?? "",
          }}
        />
      </section>

      <section
        aria-labelledby="verify-h"
        className="space-y-3 rounded-xl border bg-card p-5"
      >
        <h2 id="verify-h" className="text-lg font-semibold">
          {v("title")}
        </h2>
        <p className="text-sm text-muted-foreground">{v("intro")}</p>
        <p className="text-sm">
          <span className="font-medium">{v("statusLabel")}</span>{" "}
          {v(`status.${org.verification}`)}
        </p>
        {org.verification === "rejected" && latest?.notes ? (
          <p role="status" className="rounded-md bg-destructive/10 p-3 text-sm">
            <strong>{v("rejectedNotes")}</strong> {latest.notes}
          </p>
        ) : null}
        {org.verification === "unverified" ||
        org.verification === "rejected" ? (
          <VerificationUpload
            orgId={org.id}
            hasRegistration={Boolean(org.registration_number)}
          />
        ) : null}
        {org.verification === "pending" ? (
          <p className="text-sm">{v("pendingBody")}</p>
        ) : null}
        {org.verification === "verified" ? (
          <p className="text-sm text-brand-text">{v("verifiedBody")}</p>
        ) : null}
      </section>
    </div>
  );
}
