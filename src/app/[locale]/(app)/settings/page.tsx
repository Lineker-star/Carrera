import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import {
  DeleteAccount,
  RestoreAccount,
  SignOutButton,
} from "@/features/settings/account-actions";
import { ProfileForm } from "@/features/settings/profile-form";
import { Plus } from "lucide-react";
import { ProgressRing } from "@/components/brand/progress-ring";
import { buttonVariants } from "@/components/ui/button";
import {
  AnalyticsToggle,
  ExportButton,
  LiteToggle,
  MarketingToggle,
} from "@/features/settings/privacy-tools";
import { Link } from "@/i18n/navigation";
import { isLite, LITE_COOKIE } from "@/lib/lite";
import { cn } from "@/lib/utils";
import { createClient } from "@/server/supabase/server";
import { getPlatformRoles, requireOnboardedUser } from "@/server/auth/guards";
import { getMyCompleteness } from "@/server/queries/onboarding";
import { listMyOrgs } from "@/server/queries/orgs";

const MISSING_HREF: Record<string, string> = {
  full_name: "/settings#profile-h",
  headline: "/settings#profile-h",
  bio: "/settings#profile-h",
  location: "/settings#profile-h",
  contact: "/settings",
  skills: "/onboarding?edit=1&step=4",
  goals: "/onboarding?edit=1&step=5",
  cv: "/onboarding?edit=1&step=6",
};

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/settings">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "settings" });
  return { title: t("title") };
}

export default async function SettingsPage({
  params,
}: PageProps<"/[locale]/settings">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { user, profile } = await requireOnboardedUser("/settings");
  const [t, format, completeness, orgs, roles] = await Promise.all([
    getTranslations("settings"),
    getFormatter(),
    getMyCompleteness(),
    listMyOrgs(user.id),
    getPlatformRoles(user.id),
  ]);
  const supabase = await createClient();
  const lite = isLite(
    (await cookies()).get(LITE_COOKIE)?.value,
    (await headers()).get("save-data"),
  );
  const analyticsOptOut =
    (await supabase.rpc("my_analytics_opt_out")).data === true;
  const { data: lastMarketing } = await supabase
    .from("consents")
    .select("granted")
    .eq("user_id", user.id)
    .eq("kind", "marketing")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const marketing = lastMarketing?.granted === true;
  const isStaff = roles.some((r) => r === "admin" || r === "moderator");

  const purgeDate = profile.deleted_at
    ? new Date(new Date(profile.deleted_at).getTime() + 30 * 86_400_000)
    : null;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </div>

      {purgeDate ? (
        <section
          role="alert"
          className="space-y-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4"
        >
          <h2 className="font-semibold">{t("delete.pendingTitle")}</h2>
          <p className="text-sm">
            {t("delete.pendingBody", {
              date: format.dateTime(purgeDate, { dateStyle: "long" }),
            })}
          </p>
          <RestoreAccount />
        </section>
      ) : null}

      <section
        aria-labelledby="complete-h"
        className="flex flex-wrap items-start gap-4 rounded-xl border bg-card p-5"
      >
        <ProgressRing
          value={completeness.score}
          label={t("completeness.label")}
          size={72}
        />
        <div className="min-w-0 flex-1 space-y-2">
          <h2 id="complete-h" className="text-lg font-semibold">
            {t("completeness.title", { score: completeness.score })}
          </h2>
          {completeness.missing.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("completeness.done")}
            </p>
          ) : (
            <ul className="space-y-1 text-sm">
              {completeness.missing.map((m) => (
                <li key={m}>
                  <Link
                    href={MISSING_HREF[m] ?? "/settings"}
                    className="inline-flex min-h-11 items-center underline"
                  >
                    {t(`completeness.missing.${m}`)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section
        aria-labelledby="billing-h"
        className="space-y-3 rounded-xl border bg-card p-5"
      >
        <h2 id="billing-h" className="text-lg font-semibold">
          {t("billing.title")}
        </h2>
        <ul className="space-y-1 text-sm">
          <li>
            <Link
              href="/plus"
              className="inline-flex min-h-11 items-center underline"
            >
              {t("billing.plus")}
            </Link>
          </li>
          <li>
            <Link
              href="/orders"
              className="inline-flex min-h-11 items-center underline"
            >
              {t("billing.orders")}
            </Link>
          </li>
        </ul>
      </section>

      <section
        aria-labelledby="data-h"
        className="space-y-4 rounded-xl border bg-card p-5"
      >
        <h2 id="data-h" className="text-lg font-semibold">
          {t("data.title")}
        </h2>
        <LiteToggle enabled={lite} />
        <AnalyticsToggle optedOut={analyticsOptOut} />
        <MarketingToggle granted={marketing} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="max-w-md">
            <p className="font-medium">{t("data.exportTitle")}</p>
            <p className="text-sm text-muted-foreground">
              {t("data.exportBody")}
            </p>
          </div>
          <ExportButton />
        </div>
      </section>

      <section
        aria-labelledby="orgs-h"
        className="space-y-3 rounded-xl border bg-card p-5"
      >
        <h2 id="orgs-h" className="text-lg font-semibold">
          {t("orgs.title")}
        </h2>
        {orgs.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("orgs.empty")}</p>
        ) : (
          <ul className="divide-y">
            {orgs.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/org/${o.slug}`}
                  className="flex min-h-11 items-center justify-between gap-2 text-sm hover:underline"
                >
                  <span className="font-medium">{o.name}</span>
                  <span className="text-muted-foreground">
                    {t(`orgs.roles.${o.role}`)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link
          href="/org/new"
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          <Plus aria-hidden="true" />
          {t("orgs.create")}
        </Link>
        {isStaff ? (
          <p>
            <Link href="/admin/orgs" className="text-sm underline">
              {t("orgs.adminLink")}
            </Link>
          </p>
        ) : null}
      </section>

      <section
        aria-labelledby="account-h"
        className="space-y-2 rounded-xl border bg-card p-5"
      >
        <h2 id="account-h" className="text-lg font-semibold">
          {t("account.title")}
        </h2>
        <dl className="grid gap-1 text-sm sm:grid-cols-[8rem_1fr]">
          {profile.phone ? (
            <>
              <dt className="text-muted-foreground">{t("account.phone")}</dt>
              <dd>{profile.phone}</dd>
            </>
          ) : null}
          {user.email ? (
            <>
              <dt className="text-muted-foreground">{t("account.email")}</dt>
              <dd>{user.email}</dd>
            </>
          ) : null}
        </dl>
      </section>

      <section
        aria-labelledby="profile-h"
        className="space-y-4 rounded-xl border bg-card p-5"
      >
        <h2 id="profile-h" className="text-lg font-semibold">
          {t("profile.title")}
        </h2>
        <ProfileForm
          defaults={{
            full_name: profile.full_name ?? "",
            headline: profile.headline ?? "",
            bio: profile.bio ?? "",
            region: profile.region ?? "",
            city: profile.city ?? "",
            locale: profile.locale === "en" ? "en" : "fr",
          }}
        />
      </section>

      <section
        aria-labelledby="session-h"
        className="flex items-center justify-between gap-4 rounded-xl border bg-card p-5"
      >
        <h2 id="session-h" className="text-lg font-semibold">
          {t("session.title")}
        </h2>
        <SignOutButton />
      </section>

      {!purgeDate ? (
        <section
          aria-labelledby="danger-h"
          className="space-y-3 rounded-xl border border-destructive/40 p-5"
        >
          <h2 id="danger-h" className="text-lg font-semibold">
            {t("delete.title")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("delete.body")}</p>
          <DeleteAccount />
        </section>
      ) : null}
    </div>
  );
}
