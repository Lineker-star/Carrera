import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CATEGORIES } from "@/features/settings/notification-categories";
import {
  NotificationPrefsForm,
  type PrefRow,
} from "@/features/settings/notification-prefs-form";
import { PushToggle } from "@/features/settings/push-toggle";
import { Link } from "@/i18n/navigation";
import { publicEnv } from "@/lib/env";
import { requireOnboardedUser } from "@/server/auth/guards";
import { smsConfigured } from "@/server/notifications/sms";
import { whatsappConfigured } from "@/server/notifications/whatsapp";
import { createClient } from "@/server/supabase/server";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/settings/notifications">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "settings.notifications",
  });
  return { title: t("title"), robots: { index: false } };
}

export default async function NotificationSettingsPage({
  params,
}: PageProps<"/[locale]/settings/notifications">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { user } = await requireOnboardedUser("/settings/notifications");
  const t = await getTranslations("settings.notifications");
  const supabase = await createClient();
  const { data } = await supabase
    .from("notification_preferences")
    .select("category, in_app, email, push, sms, whatsapp")
    .eq("user_id", user.id);
  const saved = new Map((data ?? []).map((r) => [r.category, r]));
  const initial = CATEGORIES.map((category): PrefRow => ({
    category,
    in_app: saved.get(category)?.in_app ?? true,
    email: saved.get(category)?.email ?? true,
    push: saved.get(category)?.push ?? true,
    sms: saved.get(category)?.sms ?? false,
    whatsapp: saved.get(category)?.whatsapp ?? false,
  }));
  const vapid = publicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const pushAvailable = Boolean(vapid);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <p className="text-sm">
          <Link href="/settings" className="underline">
            {t("back")}
          </Link>
        </p>
        <h1 className="mt-2 text-2xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("intro")}</p>
      </header>
      {vapid ? <PushToggle publicKey={vapid} /> : null}
      <NotificationPrefsForm
        initial={initial}
        pushAvailable={pushAvailable}
        smsAvailable={smsConfigured()}
        whatsappAvailable={whatsappConfigured()}
      />
      {smsConfigured() || whatsappConfigured() ? (
        <p className="text-sm text-muted-foreground">{t("phoneNote")}</p>
      ) : null}
    </div>
  );
}
