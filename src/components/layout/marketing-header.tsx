import { Menu } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/brand/logo";
import { Link } from "@/i18n/navigation";
import { LanguageSwitcher } from "./language-switcher";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";

const sections = [
  ["courses", "/courses"],
  ["openings", "/openings"],
  ["companies", "/companies"],
  ["salaries", "/salaries"],
  ["how", "/#how"],
  ["employers", "/#employers"],
  ["faq", "/#faq"],
] as const;

export async function MarketingHeader() {
  const t = await getTranslations("nav");
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="Carreraa" className="rounded-md">
          <Logo />
        </Link>

        <nav aria-label={t("main")} className="ms-6 hidden lg:block">
          <ul className="flex items-center gap-1">
            {sections.map(([key, href]) => (
              <li
                key={key}
                className={
                  href.startsWith("/#") ? "hidden xl:block" : undefined
                }
              >
                <Link
                  href={href}
                  className="rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap text-muted-foreground hover:text-foreground"
                >
                  {t(key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ms-auto flex items-center gap-2">
          <LanguageSwitcher collapse />
          <ThemeToggle />
          <Link
            href="/sign-in"
            className={cn(
              buttonVariants({ size: "sm" }),
              "hidden min-h-9 sm:inline-flex",
            )}
          >
            {t("signIn")}
          </Link>
          {/* Mobile menu: native <details>, zero JavaScript. */}
          <details className="group relative lg:hidden">
            <summary
              aria-label={t("menu")}
              className="grid size-9 cursor-pointer list-none place-items-center rounded-md hover:bg-accent [&::-webkit-details-marker]:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </summary>
            <nav
              aria-label={t("main")}
              className="absolute end-0 top-11 w-64 rounded-xl border bg-popover p-2 shadow-lg"
            >
              <ul>
                {sections.map(([key, href]) => (
                  <li key={key}>
                    <Link
                      href={href}
                      className="flex min-h-11 items-center rounded-md px-3 text-sm font-medium hover:bg-accent"
                    >
                      {t(key)}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href="/sign-in"
                className={cn(buttonVariants(), "mt-2 min-h-11 w-full")}
              >
                {t("signIn")}
              </Link>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
