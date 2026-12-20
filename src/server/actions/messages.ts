"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/result";
import { authedContext, mapDbError } from "../auth/action-context";

const id = z.uuid();

/** Opens (or returns) the thread for an application; applicant and the hiring team may call it. */
export async function startApplicationThread(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = id.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid application");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("start_application_thread", {
    p_app: parsed.data,
  });
  if (error || !data) return mapDbError(error ?? { code: "", message: "" });
  return ok({ id: data });
}

export async function startDirectConversation(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = id.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid user");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("start_direct", {
    p_user: parsed.data,
  });
  if (error || !data) return mapDbError(error ?? { code: "", message: "" });
  return ok({ id: data });
}

const sendSchema = z.object({
  conversationId: id,
  body: z.string().trim().min(1).max(4000),
});

export async function sendMessage(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid message");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("send_message", {
    p_conv: parsed.data.conversationId,
    p_body: parsed.data.body,
  });
  if (error || !data) return mapDbError(error ?? { code: "", message: "" });
  return ok({ id: data });
}

export async function markConversationRead(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = id.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid conversation");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("mark_conversation_read", {
    p_conv: parsed.data,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}

export async function blockUser(input: unknown): Promise<ActionResult<null>> {
  const parsed = id.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid user");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("block_user", {
    p_user: parsed.data,
  });
  if (error) return mapDbError(error);
  revalidatePath("/messages", "layout");
  return ok(null);
}

export async function unblockUser(input: unknown): Promise<ActionResult<null>> {
  const parsed = id.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid user");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("user_blocks")
    .delete()
    .eq("blocker_id", ctx.user.id)
    .eq("blocked_id", parsed.data);
  if (error) return mapDbError(error);
  revalidatePath("/messages", "layout");
  return ok(null);
}

const reportSchema = z.object({
  messageId: id,
  reason: z.enum([
    "scam",
    "payment_request",
    "discrimination",
    "spam",
    "inappropriate",
    "other",
  ]),
  details: z.string().trim().max(500).optional(),
});

export async function reportMessage(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid report");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("report_message", {
    p_message: parsed.data.messageId,
    p_reason: parsed.data.reason,
    p_details: parsed.data.details ?? undefined,
  });
  if (error) return mapDbError(error);
  return ok(null);
}
