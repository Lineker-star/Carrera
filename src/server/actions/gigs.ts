"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { GIG_CATEGORIES } from "@/features/gigs/categories";
import { fail, ok, type ActionResult } from "@/lib/result";
import { authedContext, mapDbError } from "../auth/action-context";
import { requirePlatformRole } from "../auth/guards";

const id = z.uuid();

async function call<T = null>(
  rpc: string,
  args: Record<string, unknown>,
  paths: string[] = ["/gigs"],
): Promise<ActionResult<T>> {
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc(rpc as never, args as never);
  if (error) return mapDbError(error);
  for (const p of paths) revalidatePath(p, "page");
  return ok((data ?? null) as T);
}

const invalid = () => fail("invalid_input", "Invalid input");

export async function saveGigListing(
  input: unknown,
): Promise<ActionResult<string>> {
  const p = z
    .object({
      id: id.nullable(),
      title: z.string().trim().min(5).max(120),
      description: z.string().trim().max(3000),
      category: z.enum(GIG_CATEGORIES),
      city: z.string().trim().max(80),
      price: z.number().int().min(500).max(100_000_000),
      status: z.enum(["active", "paused"]),
    })
    .safeParse(input);
  if (!p.success) return invalid();
  return call<string>(
    "save_gig_listing",
    {
      p_id: p.data.id,
      p_title: p.data.title,
      p_description: p.data.description,
      p_category: p.data.category,
      p_city: p.data.city || null,
      p_price: p.data.price,
      p_status: p.data.status,
    },
    ["/gigs", "/gigs/mine"],
  );
}

export async function deleteGigListing(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = id.safeParse(input);
  if (!p.success) return invalid();
  return call("delete_gig_listing", { p_id: p.data }, ["/gigs", "/gigs/mine"]);
}

export async function requestGigQuote(
  input: unknown,
): Promise<ActionResult<string>> {
  const p = z
    .object({ listingId: id, brief: z.string().trim().min(10).max(2000) })
    .safeParse(input);
  if (!p.success) return invalid();
  return call<string>(
    "request_gig_quote",
    { p_listing: p.data.listingId, p_brief: p.data.brief },
    ["/gigs/quotes"],
  );
}

export async function submitGigQuote(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z
    .object({
      quoteId: id,
      days: z.number().int().min(1).max(365),
      note: z.string().trim().max(1000),
      milestones: z
        .array(
          z.object({
            title: z.string().trim().min(2).max(120),
            amount_minor: z.number().int().min(500).max(100_000_000),
          }),
        )
        .min(1)
        .max(5),
    })
    .safeParse(input);
  if (!p.success) return invalid();
  return call(
    "submit_gig_quote",
    {
      p_quote: p.data.quoteId,
      p_days: p.data.days,
      p_note: p.data.note,
      p_milestones: p.data.milestones,
    },
    [`/gigs/quotes/${p.data.quoteId}`, "/gigs/quotes"],
  );
}

const quotePaths = (q: string) => [`/gigs/quotes/${q}`, "/gigs/quotes"];

export async function respondGigQuote(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z.object({ quoteId: id, accept: z.boolean() }).safeParse(input);
  if (!p.success) return invalid();
  return call(
    "respond_gig_quote",
    { p_quote: p.data.quoteId, p_accept: p.data.accept },
    quotePaths(p.data.quoteId),
  );
}

export async function cancelGigQuote(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = id.safeParse(input);
  if (!p.success) return invalid();
  return call("cancel_gig_quote", { p_quote: p.data }, quotePaths(p.data));
}

export async function deliverGigMilestone(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z
    .object({ quoteId: id, milestoneId: id, note: z.string().trim().max(2000) })
    .safeParse(input);
  if (!p.success) return invalid();
  return call(
    "deliver_gig_milestone",
    { p_milestone: p.data.milestoneId, p_note: p.data.note },
    quotePaths(p.data.quoteId),
  );
}

export async function releaseGigMilestone(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z.object({ quoteId: id, milestoneId: id }).safeParse(input);
  if (!p.success) return invalid();
  return call(
    "release_gig_milestone",
    { p_milestone: p.data.milestoneId },
    quotePaths(p.data.quoteId),
  );
}

export async function disputeGigMilestone(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z
    .object({
      quoteId: id,
      milestoneId: id,
      reason: z.string().trim().min(10).max(2000),
    })
    .safeParse(input);
  if (!p.success) return fail("notes_required", "Describe the problem");
  return call(
    "dispute_gig_milestone",
    { p_milestone: p.data.milestoneId, p_reason: p.data.reason },
    quotePaths(p.data.quoteId),
  );
}

export async function leaveGigReview(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z
    .object({
      quoteId: id,
      rating: z.number().int().min(1).max(5),
      body: z.string().trim().max(1000),
    })
    .safeParse(input);
  if (!p.success) return invalid();
  return call(
    "leave_gig_review",
    { p_quote: p.data.quoteId, p_rating: p.data.rating, p_body: p.data.body },
    quotePaths(p.data.quoteId),
  );
}

export async function resolveGigDispute(
  input: unknown,
): Promise<ActionResult<null>> {
  await requirePlatformRole(["admin", "finance"]);
  const p = z
    .object({
      milestoneId: id,
      action: z.enum(["release", "refund"]),
      note: z.string().trim().min(3).max(1000),
    })
    .safeParse(input);
  if (!p.success) return fail("notes_required", "A note is required");
  return call(
    "resolve_gig_dispute",
    {
      p_milestone: p.data.milestoneId,
      p_action: p.data.action,
      p_note: p.data.note,
    },
    ["/admin/disputes"],
  );
}
