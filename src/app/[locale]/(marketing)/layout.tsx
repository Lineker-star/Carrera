import { setRequestLocale } from "next-intl/server";
import { ClientMessages } from "@/i18n/client-messages-provider";
import { GuideLauncher } from "@/features/guide/guide-launcher";
import { MarketingFooter } from "@/components/layout/marketing-footer";
import { SiteBanners } from "@/components/layout/site-banners";
import { MarketingHeader } from "@/components/layout/marketing-header";

export default async function MarketingLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteBanners />
      <MarketingHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <MarketingFooter />
      <ClientMessages ns={["guide"]}>
        <GuideLauncher />
      </ClientMessages>
    </div>
  );
}
