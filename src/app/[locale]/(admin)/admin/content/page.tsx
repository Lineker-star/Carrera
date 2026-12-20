import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BannerForm, FaqForm } from "@/features/admin/cms-forms";
import { requirePlatformRole } from "@/server/auth/guards";
import { listBannersAdmin, listFaqsAdmin } from "@/server/queries/admin";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/content">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.content" });
  return { title: t("title"), robots: { index: false } };
}

export default async function AdminContentPage({
  params,
}: PageProps<"/[locale]/admin/content">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin"]);
  const [t, banners, faqs] = await Promise.all([
    getTranslations("admin.content"),
    listBannersAdmin(),
    listFaqsAdmin(),
  ]);
  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </div>
      <section aria-labelledby="banners" className="space-y-4">
        <h2 id="banners" className="text-xl font-semibold">
          {t("banners")}
        </h2>
        <BannerForm />
        {banners.map((b) => (
          <BannerForm key={b.id} banner={b} />
        ))}
      </section>
      <section aria-labelledby="faqs" className="space-y-4">
        <h2 id="faqs" className="text-xl font-semibold">
          {t("faqs")}
        </h2>
        <FaqForm />
        {faqs.map((f) => (
          <FaqForm key={f.id} faq={f} />
        ))}
      </section>
    </div>
  );
}
