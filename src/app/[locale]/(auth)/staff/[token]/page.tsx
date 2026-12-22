import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { StaffSignInForm } from "@/features/auth/staff-sign-in-form";
import { validStaffToken } from "@/server/auth/staff-token";

export const metadata: Metadata = {
  title: "Carreraa",
  robots: { index: false, follow: false },
};

export default async function StaffAccessPage({
  params,
}: PageProps<"/[locale]/staff/[token]">) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  // anything but the exact secret looks like a missing page
  if (!validStaffToken(token)) notFound();
  const t = await getTranslations("staff");
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("intro")}</p>
      </div>
      <StaffSignInForm token={token} />
    </div>
  );
}
