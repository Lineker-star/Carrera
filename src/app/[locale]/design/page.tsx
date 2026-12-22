import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Overlays } from "@/features/design/overlays";
import { Specimen } from "@/features/design/specimen";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
};

/**
 * Developer-only showcase. Returns 404 in production builds. Copy is
 * English-only on purpose: it is never shown to end users.
 */
export default async function DesignPage({
  params,
}: PageProps<"/[locale]/design">) {
  if (process.env.NODE_ENV === "production") notFound();
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <main id="main" className="mx-auto max-w-6xl space-y-6 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-extrabold">Carreraa design system</h1>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </header>
      <Overlays />
      <div className="grid gap-6 lg:grid-cols-2">
        <section
          aria-label="Light theme"
          className="overflow-hidden rounded-2xl border"
        >
          <h2 className="border-b bg-muted px-6 py-2 text-sm font-semibold">
            Light
          </h2>
          <Specimen />
        </section>
        <section
          aria-label="Dark theme"
          className="dark overflow-hidden rounded-2xl border"
        >
          <h2 className="border-b bg-muted px-6 py-2 text-sm font-semibold text-foreground">
            Dark
          </h2>
          <Specimen />
        </section>
      </div>
    </main>
  );
}
