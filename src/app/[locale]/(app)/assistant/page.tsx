import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { ChatPanel } from "@/features/assistant/chat-panel";
import { Link } from "@/i18n/navigation";
import { getAiStatus, listConversations } from "@/server/queries/ai";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/assistant">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "assistant" });
  return { title: t("title") };
}

export default async function AssistantPage({
  params,
}: PageProps<"/[locale]/assistant">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, format, status, conversations] = await Promise.all([
    getTranslations("assistant.chat"),
    getFormatter(),
    getAiStatus(),
    listConversations(),
  ]);
  return (
    <div className="space-y-6">
      {status.configured ? (
        <ChatPanel
          conversationId={null}
          initialMessages={[]}
          used={status.used}
          limit={status.limit}
        />
      ) : null}
      {conversations.length ? (
        <section aria-labelledby="recent" className="space-y-2">
          <h2 id="recent" className="text-lg font-semibold">
            {t("recent")}
          </h2>
          <ul className="space-y-1">
            {conversations.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/assistant/${c.id}`}
                  className="flex min-h-11 items-center justify-between gap-3 rounded-lg border px-3 text-sm hover:bg-muted"
                >
                  <span className="truncate">{c.title || t("untitled")}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {format.dateTime(new Date(c.updated_at), {
                      dateStyle: "medium",
                    })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
