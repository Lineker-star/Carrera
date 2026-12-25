import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "./client";

/** Untyped service-role client for the admin-management tables (typed once `pnpm db:types` has run). */
export function createLooseAdminClient() {
  return createAdminClient() as unknown as SupabaseClient;
}

/** Records an admin action in the audit log (service role). Never throws. */
export async function auditAdmin(
  actorId: string,
  action: string,
  after: Record<string, unknown>,
) {
  try {
    await createLooseAdminClient().from("audit_logs").insert({
      actor_id: actorId,
      action,
      target_type: "platform",
      after,
    });
  } catch {
    // auditing must not block the action it records
  }
}
