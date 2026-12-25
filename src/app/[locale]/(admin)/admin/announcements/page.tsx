import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AnnouncementForm } from "@/features/admin/announcement-form";
import { requirePlatformRole } from "@/server/auth/guards";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/announcements">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.announce" });
  return { title: t("title"), robots: { index: false } };
}

export default async function AnnouncementsPage({
  params,
}: PageProps<"/[locale]/admin/announcements">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin"]);
  const t = await getTranslations("admin.announce");
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="text-muted-foreground">{t("intro")}</p>
      <AnnouncementForm />
    </div>
  );
}
