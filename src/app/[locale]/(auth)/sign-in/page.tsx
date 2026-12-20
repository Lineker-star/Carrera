import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SignInForm } from "@/features/auth/sign-in-form";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/sign-in">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return { title: t("signIn.title") };
}

export default async function SignInPage({
  params,
  searchParams,
}: PageProps<"/[locale]/sign-in">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth");
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  const linkError = sp.error === "link_invalid";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("signIn.title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("signIn.subtitle")}</p>
      </div>
      {linkError ? (
        <p
          role="alert"
          className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
        >
          {t("linkInvalid")}
        </p>
      ) : null}
      <SignInForm next={next} />
    </div>
  );
}
