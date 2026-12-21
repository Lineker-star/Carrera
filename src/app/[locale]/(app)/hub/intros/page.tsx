import { Inbox } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Badge } from "@/components/ui/badge";
import { IntroResponse, MessageIntroButton } from "@/features/hub/intro-parts";
import { PersonName } from "@/features/network/post-parts";
import { requireOnboardedUser } from "@/server/auth/guards";
import { myIntros } from "@/server/queries/hub";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/hub/intros">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "hub.intros" });
  return { title: t("title"), robots: { index: false } };
}

export default async function IntrosPage({
  params,
}: PageProps<"/[locale]/hub/intros">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/hub/intros");
  const [t, rows] = await Promise.all([
    getTranslations("hub.intros"),
    myIntros(),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      {rows.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((i) => (
            <li key={i.id} className="space-y-2 rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-semibold">
                  {i.incoming ? t("from") : t("to")}{" "}
                  <PersonName person={i.other} />
                </span>
                <span className="flex gap-1">
                  <Badge variant="outline">{t(`kinds.${i.kind}`)}</Badge>
                  <Badge variant="secondary">{t(`status.${i.status}`)}</Badge>
                </span>
              </div>
              {i.startup_name ? (
                <p className="text-xs text-muted-foreground">
                  {t("startup")}: {i.startup_name}
                </p>
              ) : null}
              <p className="text-sm whitespace-pre-wrap">{i.message}</p>
              {i.incoming && i.status === "pending" ? (
                <IntroResponse id={i.id} />
              ) : null}
              {i.status === "accepted" ? (
                <MessageIntroButton userId={i.other.id} />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
