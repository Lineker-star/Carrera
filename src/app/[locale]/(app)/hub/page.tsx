import { BookOpen } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { listResources } from "@/server/queries/hub";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/hub">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "hub" });
  return { title: t("title"), robots: { index: false } };
}

export default async function HubPage({ params }: PageProps<"/[locale]/hub">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/hub");
  const loc = (await getLocale()) === "en" ? "en" : "fr";
  const [t, rows] = await Promise.all([
    getTranslations("hub"),
    listResources(),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <p className="text-sm text-muted-foreground">{t("intro")}</p>
      {rows.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={t("resources.emptyTitle")}
          description={t("resources.emptyBody")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id}>
              <Link
                href={`/hub/resources/${r.slug}`}
                className="block space-y-1 rounded-xl border bg-card p-4 hover:bg-muted/40"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="font-semibold">{r.title[loc]}</span>
                  <Badge variant="outline">
                    {t(`resources.kinds.${r.kind}`)}
                  </Badge>
                </span>
                <span className="block text-sm text-muted-foreground">
                  {r.summary[loc]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
