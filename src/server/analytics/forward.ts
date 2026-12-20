import "server-only";
import { createHmac } from "node:crypto";
import { createAdminClient } from "../admin/client";
import { serverEnv } from "../env";

/** Stable pseudonym: PostHog never sees the real user id. */
export function distinctId(userId: string, salt: string): string {
  return createHmac("sha256", salt).update(userId).digest("hex").slice(0, 32);
}

export type ForwardResult =
  { configured: false } | { configured: true; sent: number };

/** Sends pending analytics events to PostHog in one batch and marks them as sent. */
export async function forwardAnalytics(limit = 200): Promise<ForwardResult> {
  const env = serverEnv();
  if (!env.POSTHOG_KEY) return { configured: false };
  const salt = env.ANALYTICS_SALT ?? env.CRON_SECRET;
  if (!salt) return { configured: false };
  const db = createAdminClient();
  const { data, error } = await db.rpc("claim_analytics_events", {
    p_limit: limit,
  });
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  if (rows.length === 0) return { configured: true, sent: 0 };
  const res = await fetch(`${env.POSTHOG_HOST.replace(/\/$/, "")}/batch/`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      api_key: env.POSTHOG_KEY,
      batch: rows.map((r) => ({
        event: r.event,
        distinct_id: distinctId(r.user_id, salt),
        timestamp: r.created_at,
        properties: {
          ...(r.props as Record<string, unknown>),
          $process_person_profile: false,
          $lib: "carrera-server",
        },
      })),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`PostHog responded ${res.status}`);
  await db.rpc("mark_analytics_sent", { p_ids: rows.map((r) => r.id) });
  return { configured: true, sent: rows.length };
}
