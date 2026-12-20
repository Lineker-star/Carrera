import { CircleHelp } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AskForm } from "@/features/network/qna-parts";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { listQuestions } from "@/server/queries/network";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/network/questions">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "network.qna" });
  return { title: t("title"), robots: { index: false } };
}

export default async function QuestionsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/network/questions">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/network/questions");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const [t, format, rows] = await Promise.all([
    getTranslations("network.qna"),
    getFormatter(),
    listQuestions(q),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <form role="search" className="flex gap-2">
        <label htmlFor="qa-q" className="sr-only">
          {t("searchLabel")}
        </label>
        <Input
          id="qa-q"
          name="q"
          defaultValue={q}
          placeholder={t("searchPlaceholder")}
          className="min-h-11 min-w-0 flex-1"
        />
        <Button type="submit" className="min-h-11 shrink-0">
          {t("search")}
        </Button>
      </form>
      {rows.length === 0 ? (
        <EmptyState
          icon={CircleHelp}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {rows.map((r) => (
            <li key={r.id}>
              <Link
                href={`/network/questions/${r.id}`}
                className="block space-y-1 p-4 hover:bg-muted/50"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold">{r.title}</span>
                  {r.solved ? <Badge>{t("solved")}</Badge> : null}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {r.author.name ?? t("unknownMember")} ·{" "}
                  {t("answersCount", { count: r.answers })} ·{" "}
                  {format.relativeTime(new Date(r.created_at))}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <AskForm />
    </div>
  );
}
