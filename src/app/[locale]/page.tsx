import { getTranslations, setRequestLocale } from "next-intl/server";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("common");

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="font-heading text-4xl font-bold">{t("brand")}</h1>
      <p className="text-lg text-muted-foreground">{t("slogan")}</p>
    </main>
  );
}
