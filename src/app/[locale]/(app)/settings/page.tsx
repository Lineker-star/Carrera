import type { Metadata } from "next";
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
import { requireUser } from "@/server/auth/guards";
import { getMyProfile } from "@/server/queries/profile";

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
  const user = await requireUser("/settings");
  const [t, format, profile] = await Promise.all([
    getTranslations("settings"),
    getFormatter(),
    getMyProfile(user.id),
  ]);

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
