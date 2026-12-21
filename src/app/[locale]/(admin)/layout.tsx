import { ClientMessages } from "@/i18n/client-messages-provider";
import { setRequestLocale } from "next-intl/server";
import { AdminShell } from "@/components/layout/admin-shell";
import { requirePlatformRole } from "@/server/auth/guards";

export default async function AdminLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  // 404 for anyone without a platform role.
  await requirePlatformRole(["admin", "moderator", "support", "finance"]);
  return (
    <ClientMessages full>
      <AdminShell>{children}</AdminShell>
    </ClientMessages>
  );
}
