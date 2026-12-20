import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations("errorPage");
  return (
    <div className="mx-auto max-w-md space-y-4 px-4 py-20 text-center">
      <p className="text-5xl font-extrabold text-brand-text">404</p>
      <h1 className="text-2xl font-bold">{t("notFoundTitle")}</h1>
      <p className="text-muted-foreground">{t("notFoundBody")}</p>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
      >
        {t("home")}
      </Link>
    </div>
  );
}
