"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { reviewSchema } from "@/features/orgs/schemas";
import { fail, ok, type ActionResult } from "@/lib/result";
import { setAuthBan } from "../admin/ban";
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

const uuid = z.uuid();

const suspendSchema = z.object({
  userId: uuid,
  suspended: z.boolean(),
  reason: z.string().trim().max(300).optional(),
});

/** Suspends or reinstates a user: SQL checks the admin role and audits; then sign-in is banned in Auth. */
export async function setUserSuspended(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = suspendSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid request");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("admin_set_suspended", {
    p_user: parsed.data.userId,
    p_suspended: parsed.data.suspended,
    p_reason: parsed.data.reason,
  });
  if (error) return mapDbError(error);
  const banErr = await setAuthBan(parsed.data.userId, parsed.data.suspended);
  if (banErr) return fail("unknown", banErr.message);
  revalidatePath("/admin/users");
  return ok(null);
}

const roleSchema = z.object({
  userId: uuid,
  role: z.enum(["admin", "moderator", "support", "finance"]),
  grant: z.boolean(),
});

export async function setUserRole(input: unknown): Promise<ActionResult<null>> {
  const parsed = roleSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid request");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("admin_set_role", {
    p_user: parsed.data.userId,
    p_role: parsed.data.role,
    p_grant: parsed.data.grant,
  });
  if (error) return mapDbError(error);
  revalidatePath("/admin/users");
  return ok(null);
}

const flagSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{2,59}$/),
  enabled: z.boolean(),
});

export async function setFeatureFlag(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = flagSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid flag");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("admin_set_flag", {
    p_key: parsed.data.key,
    p_enabled: parsed.data.enabled,
  });
  if (error) return mapDbError(error);
  revalidatePath("/admin/flags");
  return ok(null);
}

const text = (max: number) => z.string().trim().min(1).max(max);
const bilingual = (max: number) => z.object({ en: text(max), fr: text(max) });

const bannerSchema = z.object({
  id: uuid.optional(),
  message: bilingual(280),
  level: z.enum(["info", "warning"]),
  link: z
    .string()
    .trim()
    .max(300)
    .regex(/^(\/|https:\/\/)/)
    .optional()
    .or(z.literal("")),
  endsAt: z.iso.datetime().optional().or(z.literal("")),
  active: z.boolean(),
});

export async function saveBanner(input: unknown): Promise<ActionResult<null>> {
  const parsed = bannerSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid banner");
  const d = parsed.data;
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("admin_save_banner", {
    // null (not undefined) so PostgREST sends every argument of the function
    p_id: (d.id ?? null) as string,
    p_message: d.message,
    p_level: d.level,
    p_link: (d.link || null) as string,
    p_starts: null as unknown as string,
    p_ends: (d.endsAt || null) as string,
    p_active: d.active,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}

export async function deleteBanner(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = uuid.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid banner");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("admin_delete_banner", {
    p_id: parsed.data,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}

const faqSchema = z.object({
  id: uuid.optional(),
  question: z.object({
    en: z.string().trim().min(3).max(200),
    fr: z.string().trim().min(3).max(200),
  }),
  answer: z.object({
    en: z.string().trim().min(3).max(2000),
    fr: z.string().trim().min(3).max(2000),
  }),
  position: z.number().int().min(0).max(9999),
  published: z.boolean(),
});

export async function saveFaq(input: unknown): Promise<ActionResult<null>> {
  const parsed = faqSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid FAQ");
  const d = parsed.data;
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("admin_save_faq", {
    p_id: (d.id ?? null) as string,
    p_question: d.question,
    p_answer: d.answer,
    p_position: d.position,
    p_published: d.published,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}

export async function deleteFaq(input: unknown): Promise<ActionResult<null>> {
  const parsed = uuid.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid FAQ");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("admin_delete_faq", {
    p_id: parsed.data,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}
