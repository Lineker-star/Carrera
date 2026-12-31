import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SupportTopic } from "@/features/support/schemas";
import { createClient } from "../supabase/server";

export type SupportTicket = {
  id: string;
  user_id: string | null;
  name: string;
  email: string;
  topic: SupportTopic;
  message: string;
  status: "open" | "answered" | "closed";
  reply: string | null;
  replied_at: string | null;
  created_at: string;
};
const cols =
  "id, user_id, name, email, topic, message, status, reply, replied_at, created_at";

const db = async () => (await createClient()) as unknown as SupabaseClient;

export async function myTickets(userId: string): Promise<SupportTicket[]> {
  const { data } = await (
    await db()
  )
    .from("support_tickets")
    .select(cols)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(10);
  return (data ?? []) as SupportTicket[];
}

/** Staff inbox: open requests oldest first, the others most recent first. */
export async function listTickets(open: boolean): Promise<SupportTicket[]> {
  const q = (await db()).from("support_tickets").select(cols).limit(100);
  const { data } = await (open
    ? q.eq("status", "open").order("created_at")
    : q.neq("status", "open").order("replied_at", { ascending: false }));
  return (data ?? []) as SupportTicket[];
}

export async function countOpenTickets(): Promise<number> {
  const { count } = await (
    await db()
  )
    .from("support_tickets")
    .select("id", { count: "exact", head: true })
    .eq("status", "open");
  return count ?? 0;
}
