import { setRequestLocale } from "next-intl/server";
import { Logo } from "@/components/brand/logo";
import { Pattern } from "@/components/brand/pattern";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Link } from "@/i18n/navigation";

export default async function AuthLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <div className="relative flex min-h-dvh flex-col bg-surface">
      <Pattern />
      <header className="relative flex items-center justify-between p-4">
        <Link href="/" aria-label="Carrera">
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </header>
      <main
        id="main"
        className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center p-4 pb-16"
      >
        <div className="rounded-2xl border bg-card p-6 shadow-sm">
          {children}
        </div>
      </main>
    </div>
  );
}
