import { getTranslations } from "next-intl/server";
import { OG_SIZE, ogCard } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Carreraa";

export default async function Image({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home.hero" });
  return ogCard({
    title: t("title"),
    tagline: "Learn. Prove. Work. Grow.",
  });
}
