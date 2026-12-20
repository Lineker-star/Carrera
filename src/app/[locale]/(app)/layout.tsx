import { setRequestLocale } from "next-intl/server";
import { AppShell } from "@/components/layout/app-shell";

// Route guards (signed-in only) are added with auth in Phase 2.
export default async function AppLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AppShell>{children}</AppShell>;
}
