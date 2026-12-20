import { setRequestLocale } from "next-intl/server";
import { AdminShell } from "@/components/layout/admin-shell";

// Platform-role guards are added with auth in Phase 2.
export default async function AdminLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AdminShell>{children}</AdminShell>;
}
