"use server";

import { revalidatePath } from "next/cache";
import { reviewSchema } from "@/features/orgs/schemas";
import { fail, ok, type ActionResult } from "@/lib/result";
import { authedContext, mapDbError } from "../auth/action-context";

/** Approve/reject an organisation verification request (admin or moderator; enforced in SQL). */
export async function reviewVerification(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid review");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("review_verification_request", {
    p_request: parsed.data.requestId,
    p_approve: parsed.data.approve,
    p_notes: parsed.data.notes ?? undefined,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}
