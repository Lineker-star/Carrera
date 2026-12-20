import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LEGAL_DOCS } from "@/lib/legal";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/legal">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "legal.meta" });
  return { title: t("index"), alternates: { canonical: `/${locale}/legal` } };
}

export default async function LegalIndexPage({
  params,
}: PageProps<"/[locale]/legal">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, tl] = await Promise.all([
    getTranslations("legal.meta"),
    getTranslations("legal"),
  ]);
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12">
      <header>
        <h1 className="text-3xl font-bold">{t("index")}</h1>
        <p className="mt-2 text-muted-foreground">{t("indexIntro")}</p>
      </header>
      <ul className="divide-y rounded-xl border bg-card">
        {LEGAL_DOCS.map((d) => (
          <li key={d}>
            <Link
              href={`/legal/${d}`}
              className="block min-h-11 p-4 hover:bg-muted/50"
            >
              <span className="block font-semibold">{tl(`${d}.title`)}</span>
              <span className="text-sm text-muted-foreground">
                {tl(`${d}.summary`)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
