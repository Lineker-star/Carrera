import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { StartupForm } from "@/features/hub/startup-forms";
import { requireOnboardedUser } from "@/server/auth/guards";
import { myStartups } from "@/server/queries/hub";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/hub/startups/mine">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "hub.startups" });
  return { title: t("manage"), robots: { index: false } };
}

export default async function MyStartupsPage({
  params,
}: PageProps<"/[locale]/hub/startups/mine">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/hub/startups/mine");
  const [t, rows] = await Promise.all([
    getTranslations("hub.startups"),
    myStartups(),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("manage")}</h1>
      <p className="text-sm text-muted-foreground">{t("manageIntro")}</p>
      {rows.map((s) => (
        <StartupForm key={s.id} startup={s} />
      ))}
      <StartupForm />
    </div>
  );
}
