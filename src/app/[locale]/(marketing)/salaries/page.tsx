import { Banknote } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { getSalaryInsights } from "@/server/queries/companies";

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/salaries">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "salaries" });
  return {
    title: t("title"),
    description: t("subtitle"),
    alternates: { canonical: `/${locale}/salaries` },
  };
}

export default async function SalariesPage({
  params,
}: PageProps<"/[locale]/salaries">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, tj, format, rows] = await Promise.all([
    getTranslations("salaries"),
    getTranslations("jobs"),
    getFormatter(),
    getSalaryInsights(),
  ]);
  const money = (n: number) =>
    format.number(n, {
      style: "currency",
      currency: "XAF",
      maximumFractionDigits: 0,
    });
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 md:py-12">
      <div>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </div>
      {rows.length === 0 ? (
        <EmptyState
          icon={Banknote}
          title={t("empty")}
          description={t("emptyHint")}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{t("title")}</caption>
            <thead className="bg-muted/50">
              <tr>
                <th scope="col" className="p-3">
                  {t("type")}
                </th>
                <th scope="col" className="p-3">
                  {t("median")}
                </th>
                <th scope="col" className="p-3">
                  {t("range")}
                </th>
                <th scope="col" className="p-3">
                  {t("samples")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.type} className="border-t">
                  <th scope="row" className="p-3 font-medium">
                    {tj(`types.${r.type}`)}
                  </th>
                  <td className="p-3">{money(r.median)}</td>
                  <td className="p-3">
                    {money(r.min)} – {money(r.max)}
                  </td>
                  <td className="p-3">{r.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">{t("note")}</p>
    </div>
  );
}
