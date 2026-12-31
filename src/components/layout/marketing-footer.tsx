import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/brand/logo";
import { Link } from "@/i18n/navigation";
import { partnerUrl } from "@/lib/partners";
import { LanguageSwitcher } from "./language-switcher";

export async function MarketingFooter() {
  const [t, n, l, tp] = await Promise.all([
    getTranslations("footer"),
    getTranslations("nav"),
    getTranslations("legal"),
    getTranslations("partners.ecosystem"),
  ]);
  const year = new Date().getFullYear();
  return (
    <footer className="border-t bg-surface">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-4 gap-y-6 px-4 py-8 sm:px-6 sm:py-10 md:grid-cols-[1.5fr_1fr_1fr_1fr_auto] md:gap-8 lg:px-8">
        <div className="col-span-2 space-y-3 md:col-span-1">
          <Logo />
          <p className="max-w-xs text-sm text-muted-foreground">
            {t("tagline")}
          </p>
          <p className="text-sm text-muted-foreground">{t("pilot")}</p>
        </div>
        <nav aria-label={t("product")}>
          <h2 className="mb-3 text-sm font-semibold">{t("product")}</h2>
          <ul className="space-y-2 text-sm">
            {(
              [
                ["openings", "/openings"],
                ["companies", "/companies"],
                ["salaries", "/salaries"],
                ["how", "/#how"],
                ["employers", "/#employers"],
                ["institutions", "/#institutions"],
                ["help", "/help"],
              ] as const
            ).map(([key, href]) => (
              <li key={key}>
                <Link
                  href={href}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {n(key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label={t("legal")}>
          <h2 className="mb-3 text-sm font-semibold">{t("legal")}</h2>
          <ul className="space-y-2 text-sm">
            {(
              ["terms", "privacy", "cookies", "employers", "community"] as const
            ).map((d) => (
              <li key={d}>
                <Link
                  href={`/legal/${d}`}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {l(`${d}.title`)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label={tp("title")}>
          <h2 className="mb-3 text-sm font-semibold">{tp("title")}</h2>
          <ul className="space-y-2 text-sm">
            <li>
              <a
                href={partnerUrl("acadexxa", "/", "footer")}
                target="_blank"
                rel="noopener"
                className="text-muted-foreground hover:text-foreground"
              >
                {tp("acadexxa")}
              </a>
            </li>
            <li>
              <a
                href={partnerUrl("onevillage", "/", "footer")}
                target="_blank"
                rel="noopener"
                className="text-muted-foreground hover:text-foreground"
              >
                {tp("onevillage")}
              </a>
            </li>
          </ul>
        </nav>
        <LanguageSwitcher className="col-span-2 md:col-span-1 md:justify-end" />
      </div>
      <div className="border-t">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:justify-between sm:px-6 lg:px-8">
          <p>{t("rights", { year })}</p>
          <p>{t("owner")}</p>
        </div>
      </div>
    </footer>
  );
}
