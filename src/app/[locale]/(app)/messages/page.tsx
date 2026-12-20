import { MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { listConversations } from "@/server/queries/messages";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/messages">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "messages" });
  return { title: t("title"), robots: { index: false } };
}

export default async function MessagesPage({
  params,
}: PageProps<"/[locale]/messages">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/messages");
  const [t, format, rows] = await Promise.all([
    getTranslations("messages"),
    getFormatter(),
    listConversations(),
  ]);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      {rows.length === 0 ? (
        <EmptyState
          icon={MessageCircle}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {rows.map((c) => (
            <li key={c.id}>
              <Link
                href={`/messages/${c.id}`}
                className="flex min-h-16 items-start gap-3 p-4 hover:bg-muted/50"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold">
                      {c.counterpart ?? t("unknownPerson")}
                    </span>
                    {c.last_message_at ? (
                      <time
                        dateTime={c.last_message_at}
                        className="shrink-0 text-xs text-muted-foreground"
                      >
                        {format.relativeTime(new Date(c.last_message_at))}
                      </time>
                    ) : null}
                  </span>
                  {c.title ? (
                    <span className="block truncate text-xs text-muted-foreground">
                      {c.title}
                    </span>
                  ) : null}
                  <span className="block truncate text-sm text-muted-foreground">
                    {c.last_preview}
                  </span>
                </span>
                {c.unread > 0 ? (
                  <span className="mt-1 grid min-w-5 place-items-center rounded-full bg-brand px-1.5 text-xs font-bold text-brand-foreground">
                    <span aria-hidden="true">{c.unread}</span>
                    <span className="sr-only">
                      {t("unread", { count: c.unread })}
                    </span>
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
