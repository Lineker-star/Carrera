import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { LiveType } from "@/features/admin/live-types";
import { createClient } from "../supabase/server";

export type LiveRow = {
  id: string;
  label: string;
  owner: string | null;
  status: string;
  created_at: string;
  link: string;
  total: number;
};
export const LIVE_PAGE = 25;

/** Everything of one type that is public right now. Staff only (enforced in SQL). */
export async function listLiveContent(type: LiveType, q: string, page: number) {
  const db = (await createClient()) as unknown as SupabaseClient;
  const { data, error } = await db.rpc("admin_live_content", {
    p_type: type,
    p_q: q,
    p_limit: LIVE_PAGE,
    p_offset: (page - 1) * LIVE_PAGE,
  });
  if (error) throw new Error(`admin_live_content: ${error.message}`);
  const rows = (data ?? []) as LiveRow[];
  return { rows, total: Number(rows[0]?.total ?? 0) };
}
