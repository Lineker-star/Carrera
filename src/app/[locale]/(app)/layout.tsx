import { setRequestLocale } from "next-intl/server";
import { AppShell } from "@/components/layout/app-shell";
import { requireUser } from "@/server/auth/guards";

export default async function AppLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  // Defence in depth: proxy.ts redirects first, this re-verifies with getUser().
  await requireUser();
  return <AppShell>{children}</AppShell>;
}
