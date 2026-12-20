import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { VerifyForm } from "@/features/auth/verify-form";
import { redirect } from "@/i18n/navigation";
import { getMaskedPendingPhone } from "@/server/auth/otp-cookie";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/verify">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return { title: t("verify.title") };
}

export default async function VerifyPage({
  params,
  searchParams,
}: PageProps<"/[locale]/verify">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const masked = await getMaskedPendingPhone();
  // No pending OTP (expired cookie / direct visit): start over.
  if (!masked) redirect({ href: "/sign-in", locale });
  const t = await getTranslations("auth");
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">{t("verify.title")}</h1>
      <VerifyForm masked={masked!} next={next} />
    </div>
  );
}
