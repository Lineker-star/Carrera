import { getTranslations, setRequestLocale } from "next-intl/server";
import { GuestTabBar } from "@/components/layout/guest-tab-bar";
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
  const g = await getTranslations("guestNav");
  return (
    <div className="flex min-h-dvh flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <SiteBanners />
      <MarketingHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <MarketingFooter />
      <GuestTabBar
        labels={{
          label: g("label"),
          discover: g("discover"),
          jobs: g("jobs"),
          courses: g("courses"),
          companies: g("companies"),
          join: g("join"),
          account: g("account"),
        }}
      />
      <ClientMessages ns={["guide"]}>
        <GuideLauncher />
      </ClientMessages>
    </div>
  );
}
