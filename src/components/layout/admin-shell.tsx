import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { Link } from "@/i18n/navigation";
import { LanguageSwitcher } from "./language-switcher";
import { AdminNav } from "./nav-links";
import { ThemeToggle } from "./theme-toggle";

export async function AdminShell({ children }: { children: ReactNode }) {
  const t = await getTranslations("shell");
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <aside className="border-b bg-sidebar p-4 md:sticky md:top-0 md:h-dvh md:w-64 md:shrink-0 md:overflow-y-auto md:border-e md:border-b-0">
        <div className="mb-4 flex items-center justify-between md:mb-6 md:block">
          <Link href="/" aria-label="Carreraa">
            <Logo />
          </Link>
          <span className="rounded-full bg-highlight px-2 py-0.5 text-xs font-semibold text-highlight-foreground md:mt-2 md:inline-block">
            {t("admin")}
          </span>
        </div>
        <AdminNav />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-end gap-2 border-b px-4">
          <LanguageSwitcher collapse />
          <ThemeToggle />
        </header>
        <main id="main" className="flex-1 p-4 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
