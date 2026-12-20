import "server-only";
import { cache } from "react";
import { createClient } from "../supabase/server";

export type ConversationSummary = {
  id: string;
  kind: string;
  title: string | null;
  counterpart: string | null;
  last_message_at: string | null;
  last_preview: string | null;
  unread: number;
  application_id: string | null;
};

export type ConversationInfo = {
  id: string;
  kind: "direct" | "application";
  application_id: string | null;
  job_title: string | null;
  org_name: string | null;
  applicant_id: string | null;
  applicant_name: string | null;
  other_id: string | null;
  other_name: string | null;
  i_blocked: boolean;
  blocked_me: boolean;
  others_read_at: string | null;
};

export type ChatMessage = {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

export async function listConversations(): Promise<ConversationSummary[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_conversations");
  return (data ?? []) as ConversationSummary[];
}

export const unreadMessageCount = cache(async (): Promise<number> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("unread_message_count");
  return typeof data === "number" ? data : 0;
});

export async function getConversation(id: string): Promise<{
  info: ConversationInfo;
  messages: ChatMessage[];
} | null> {
  const supabase = await createClient();
  const { data: info } = await supabase.rpc("conversation_info", {
    p_conv: id,
  });
  if (!info) return null;
  const { data: rows } = await supabase
    .from("messages")
    .select("id, sender_id, body, created_at")
    .eq("conversation_id", id)
    .order("created_at", { ascending: false })
    .limit(200);
  return {
    info: info as unknown as ConversationInfo,
    messages: ((rows ?? []) as ChatMessage[]).reverse(),
  };
}
