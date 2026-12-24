import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { GOALS, GoalCoach, type Goal } from "@/features/assistant/goal-coach";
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
  searchParams,
}: PageProps<"/[locale]/assistant">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const rawGoal = Array.isArray(sp.goal) ? sp.goal[0] : sp.goal;
  const goal = (GOALS as readonly string[]).includes(rawGoal ?? "")
    ? (rawGoal as Goal)
    : undefined;
  const rawQ = Array.isArray(sp.q) ? sp.q[0] : sp.q;
  const q = rawQ?.trim().slice(0, 80) || undefined;
  const [t, format, status, conversations] = await Promise.all([
    getTranslations("assistant.chat"),
    getFormatter(),
    getAiStatus(),
    listConversations(),
  ]);
  return (
    <div className="space-y-6">
      <GoalCoach goal={goal} q={q} />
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
