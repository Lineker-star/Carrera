import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CreateOrgForm } from "@/features/orgs/org-forms";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/org/new">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "org.create" });
  return { title: t("title") };
}

export default async function NewOrgPage({
  params,
}: PageProps<"/[locale]/org/new">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("org.create");
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </div>
      <div className="rounded-xl border bg-card p-5">
        <CreateOrgForm />
      </div>
    </div>
  );
}
