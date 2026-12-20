import { redirect } from "@/i18n/navigation";
import { setRequestLocale } from "next-intl/server";

export default async function AdminIndex({
  params,
}: PageProps<"/[locale]/admin">) {
  const { locale } = await params;
  setRequestLocale(locale);
  redirect({ href: "/admin/orgs", locale });
}
