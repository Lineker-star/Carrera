"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { LIVE_TYPES } from "@/features/admin/live-types";
import { fail, ok, type ActionResult } from "@/lib/result";
import { sweepUnusedFilesAfter } from "../admin/unused-files";
import { authedContext, mapDbError } from "../auth/action-context";

const schema = z.object({
  type: z.enum(LIVE_TYPES),
  id: z.uuid(),
  reason: z.string().trim().min(2).max(1000),
});

/** Takes down one live item and tells its owner why. Staff only (enforced and audited in SQL). */
export async function removeContent(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid request");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await (ctx.supabase as unknown as SupabaseClient).rpc(
    "remove_content",
    {
      p_type: parsed.data.type,
      p_id: parsed.data.id,
      p_reason: parsed.data.reason,
    },
  );
  if (error) return mapDbError(error);
  if (parsed.data.type === "post") sweepUnusedFilesAfter();
  revalidatePath("/", "layout");
  return ok(null);
}
