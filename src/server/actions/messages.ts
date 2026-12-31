"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sanitizeFilename } from "@/lib/files";
import {
  detectMessageFile,
  MESSAGE_FILES_BUCKET,
  SNIFF_BYTES,
} from "@/lib/message-files";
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

const sendSchema = z
  .object({
    conversationId: id,
    body: z.string().trim().max(4000),
    /** Already uploaded by the browser to the sender's folder of this conversation. */
    file: z
      .object({ path: z.string().max(160), name: z.string().min(1).max(255) })
      .optional(),
  })
  .refine((v) => v.body.length > 0 || v.file);

type Ctx = Extract<Awaited<ReturnType<typeof authedContext>>, { ok: true }>;

/** Reads the first bytes of the stored file: the name and type sent by a browser prove nothing. */
async function checkStoredFile(ctx: Ctx, path: string) {
  const { data } = await ctx.supabase.storage
    .from(MESSAGE_FILES_BUCKET)
    .createSignedUrl(path, 30);
  if (!data) return fail("file_missing", "File not found");
  try {
    const res = await fetch(data.signedUrl, {
      headers: { range: `bytes=0-${SNIFF_BYTES - 1}` },
      cache: "no-store",
    });
    if (!res.ok) return fail("file_missing", "File not readable");
    const head = new Uint8Array(await res.arrayBuffer()).slice(0, SNIFF_BYTES);
    const type = detectMessageFile(head);
    return type && path.endsWith(`.${type.ext}`)
      ? null
      : fail("file_type", "Unsupported file type");
  } catch {
    return fail("upload_failed", "File check failed");
  }
}

export async function sendMessage(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid message");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { file } = parsed.data;
  if (file) {
    const bad = await checkStoredFile(ctx, file.path);
    if (bad) return bad;
  }
  const { data, error } = await ctx.supabase.rpc("send_message", {
    p_conv: parsed.data.conversationId,
    p_body: parsed.data.body,
    ...(file
      ? { p_file_path: file.path, p_file_name: sanitizeFilename(file.name) }
      : {}),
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
