"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cohortSchema, parseContacts } from "@/features/academy/schemas";
import { normalizePhone } from "@/lib/phone";
import { fail, ok, type ActionResult } from "@/lib/result";
import { authedContext, mapDbError } from "../auth/action-context";

export async function createCohort(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = cohortSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid cohort");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const v = parsed.data;
  const { data, error } = await ctx.supabase
    .from("cohorts")
    .insert({
      org_id: v.orgId,
      course_id: v.courseId,
      name: v.name,
      starts_on: v.starts_on || null,
      ends_on: v.ends_on || null,
      seat_limit: v.seat_limit ?? null,
      created_by: ctx.user.id,
    })
    .select("id")
    .single();
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok({ id: data.id });
}

export async function inviteToCohort(
  cohortId: string,
  raw: string,
): Promise<
  ActionResult<{
    created: number;
    invalid: string[];
    tokens: { contact: string; token: string }[];
  }>
> {
  if (!z.uuid().safeParse(cohortId).success || raw.length > 200_000)
    return fail("invalid_input", "Invalid input");
  const { emails, phones, invalid } = parseContacts(raw);
  const normalized: { contact: string; phone: string }[] = [];
  for (const p of phones) {
    const n = normalizePhone(p);
    if (n) normalized.push({ contact: p, phone: n });
    else invalid.push(p);
  }
  if (emails.length + normalized.length === 0)
    return fail("invalid_contact", "No valid contacts");
  if (emails.length + normalized.length > 500)
    return fail("invalid_input", "Too many contacts (max 500)");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const rows = [
    ...emails.map((email) => ({ cohort_id: cohortId, email })),
    ...normalized.map((p) => ({ cohort_id: cohortId, phone: p.phone })),
  ];
  const { data, error } = await ctx.supabase
    .from("cohort_invites")
    .insert(rows)
    .select("email, phone, token");
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok({
    created: data.length,
    invalid,
    tokens: data.map((d) => ({
      contact: d.email ?? d.phone ?? "",
      token: d.token,
    })),
  });
}

export async function acceptCohortInvite(
  token: string,
): Promise<ActionResult<{ slug: string }>> {
  if (!/^[0-9a-f]{20,64}$/.test(token))
    return fail("invite_not_found", "Invalid invitation");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("accept_cohort_invite", {
    p_token: token,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok({ slug: data });
}
