import { createBrowserClient } from "@supabase/ssr";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/types/database.types";

/** Browser client: only for Realtime subscriptions and uploads. */
export function createBrowserSupabase() {
  const env = publicEnv();
  return createBrowserClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

/**
 * Hands the signed-in user's JWT to Realtime before subscribing; without it the channel joins as
 * `anon`, and tables protected by RLS refuse the subscription.
 */
export async function authorizeRealtime(
  supabase: ReturnType<typeof createBrowserSupabase>,
) {
  const { data } = await supabase.auth.getSession();
  if (data.session) await supabase.realtime.setAuth(data.session.access_token);
}
