import { ClientMessages } from "@/i18n/client-messages-provider";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SignOutButton } from "@/features/settings/account-actions";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/suspended">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "suspended" });
  return { title: t("title"), robots: { index: false } };
}

export default async function SuspendedPage({
  params,
}: PageProps<"/[locale]/suspended">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("suspended");
  return (
    <ClientMessages ns={["settings"]}>
      <div className="mx-auto max-w-lg space-y-4 px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("body")}</p>
        <div className="flex justify-center">
          <SignOutButton />
        </div>
      </div>
    </ClientMessages>
  );
}
