import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { ChatPanel } from "@/features/assistant/chat-panel";
import { getAiStatus, getConversation } from "@/server/queries/ai";

export default async function ConversationPage({
  params,
}: PageProps<"/[locale]/assistant/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [conv, status] = await Promise.all([
    getConversation(id),
    getAiStatus(),
  ]);
  if (!conv) notFound();
  if (!status.configured) return null;
  return (
    <ChatPanel
      conversationId={conv.id}
      initialMessages={conv.messages}
      used={status.used}
      limit={status.limit}
    />
  );
}
