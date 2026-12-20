import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { AttestationForm, RevokeForm } from "@/features/orgs/credentials-forms";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/server/auth/guards";
import { getOrgContext } from "@/server/queries/orgs";
import { createClient } from "@/server/supabase/server";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/org/[slug]/credentials">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "org.credentials" });
  return { title: t("title") };
}

export default async function OrgCredentialsPage({
  params,
}: PageProps<"/[locale]/org/[slug]/credentials">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const l = (locale === "en" ? "en" : "fr") as "en" | "fr";
  const user = await requireUser(`/org/${slug}/credentials`);
  const { org, role } = await getOrgContext(slug, user.id);
  if (role !== "owner" && role !== "admin") notFound();
  const [t, format] = await Promise.all([
    getTranslations("org.credentials"),
    getFormatter(),
  ]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("credentials")
    .select("verification_code, title, issued_at, status")
    .eq("issuer_org_id", org.id)
    .order("issued_at", { ascending: false })
    .limit(50);

  return (
    <div className="space-y-8">
      <section
        aria-labelledby="issue-h"
        className="space-y-3 rounded-xl border bg-card p-5"
      >
        <h2 id="issue-h" className="text-lg font-semibold">
          {t("title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("intro")}</p>
        {org.verification === "verified" ? (
          <AttestationForm orgId={org.id} />
        ) : (
          <p role="status" className="rounded-md bg-warning/15 p-3 text-sm">
            {t("needsVerification")}{" "}
            <Link href={`/org/${slug}/settings`} className="underline">
              {t("goVerify")}
            </Link>
          </p>
        )}
      </section>
      <section aria-labelledby="issued-h" className="space-y-3">
        <h2 id="issued-h" className="text-lg font-semibold">
          {t("issuedTitle")}
        </h2>
        {(data ?? []).length === 0 ? (
          <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            {t("none")}
          </p>
        ) : (
          <ul className="divide-y rounded-xl border bg-card">
            {(data ?? []).map((c) => (
              <li
                key={c.verification_code}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div>
                  <p className="font-medium">
                    {(c.title as { en: string; fr: string })[l]}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <Link
                      href={`/verify/${c.verification_code}`}
                      className="font-mono underline"
                    >
                      {c.verification_code}
                    </Link>
                    {" · "}
                    {format.dateTime(new Date(c.issued_at), {
                      dateStyle: "medium",
                    })}{" "}
                    · {t(`status.${c.status}` as "status.active")}
                  </p>
                </div>
                {c.status === "active" ? (
                  <RevokeForm code={c.verification_code} />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
