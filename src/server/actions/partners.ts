"use server";

import { revalidatePath } from "next/cache";
import { externalCertSchema } from "@/features/partners/schemas";
import { idSchema } from "@/features/passport/schemas";
import { fail, ok, type ActionResult } from "@/lib/result";
import { authedContext, mapDbError } from "../auth/action-context";

/** Declares a certificate earned on a partner platform. It is never presented as verified by Carreraa. */
export async function addExternalCertificate(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = externalCertSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid certificate");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { count } = await ctx.supabase
    .from("external_certificates")
    .select("id", { count: "exact", head: true })
    .eq("user_id", ctx.user.id);
  if ((count ?? 0) >= 50) return fail("limit_reached", "Too many certificates");
  const { error } = await ctx.supabase.from("external_certificates").insert({
    user_id: ctx.user.id,
    provider: parsed.data.provider,
    code: parsed.data.code,
    title: parsed.data.title,
    issued_on: parsed.data.issued_on ?? null,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}

export async function removeExternalCertificate(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid id");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("external_certificates")
    .delete()
    .eq("id", parsed.data.id)
    .eq("user_id", ctx.user.id);
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}
