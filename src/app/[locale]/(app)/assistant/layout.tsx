import { getTranslations, setRequestLocale } from "next-intl/server";
import { AssistantTabs } from "@/features/assistant/assistant-tabs";
import { requireOnboardedUser } from "@/server/auth/guards";
import { getAiStatus } from "@/server/queries/ai";

export default async function AssistantLayout({
  children,
  params,
}: LayoutProps<"/[locale]/assistant">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/assistant");
  const [t, status] = await Promise.all([
    getTranslations("assistant"),
    getAiStatus(),
  ]);
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </header>
      <AssistantTabs />
      {!status.configured ? (
        <p
          role="status"
          className="rounded-xl border border-dashed p-4 text-sm"
        >
          {t("unavailable")}
        </p>
      ) : status.used >= status.limit ? (
        <p
          role="status"
          className="rounded-xl border border-dashed p-4 text-sm"
        >
          {t("quotaReached", { limit: status.limit })}
        </p>
      ) : null}
      {children}
    </div>
  );
}
