"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  COMMITMENTS,
  FUNDING_KINDS,
  LOOKING_FOR,
  RESOURCE_KINDS,
  STAGES,
} from "@/features/hub/constants";
import { fail, ok, type ActionResult } from "@/lib/result";
import { authedContext, mapDbError } from "../auth/action-context";
import { requirePlatformRole } from "../auth/guards";

const id = z.uuid();
const bilingual = z.object({
  en: z.string().trim().min(1).max(20000),
  fr: z.string().trim().min(1).max(20000),
});
const https = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^https:\/\//.test(v));
const optionalHttps = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https:\/\//.test(v));

async function call<T = null>(
  rpc: string,
  args: Record<string, unknown>,
  paths: string[],
): Promise<ActionResult<T>> {
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc(rpc as never, args as never);
  if (error) return mapDbError(error);
  for (const p of paths) revalidatePath(p, "page");
  return ok((data ?? null) as T);
}

const invalid = () => fail("invalid_input", "Invalid input");

export async function saveStartup(
  input: unknown,
): Promise<ActionResult<string>> {
  const p = z
    .object({
      id: id.nullable(),
      name: z.string().trim().min(2).max(80),
      tagline: z.string().trim().min(5).max(140),
      description: z.string().trim().max(4000),
      stage: z.enum(STAGES),
      sector: z.string().trim().max(60),
      city: z.string().trim().max(80),
      website: optionalHttps,
      lookingFor: z.array(z.enum(LOOKING_FOR)),
    })
    .safeParse(input);
  if (!p.success) return invalid();
  const v = p.data;
  return call<string>(
    "save_startup",
    {
      p_id: v.id,
      p_name: v.name,
      p_tagline: v.tagline,
      p_description: v.description,
      p_stage: v.stage,
      p_sector: v.sector,
      p_city: v.city,
      p_website: v.website,
      p_looking: v.lookingFor,
    },
    ["/hub/startups", "/hub/startups/mine"],
  );
}

export async function deleteStartup(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = id.safeParse(input);
  if (!p.success) return invalid();
  return call("delete_startup", { p_id: p.data }, [
    "/hub/startups",
    "/hub/startups/mine",
  ]);
}

export async function saveCofounderProfile(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z
    .object({
      headline: z.string().trim().min(3).max(140),
      bio: z.string().trim().max(2000),
      skills: z.array(z.string().trim().min(1).max(40)).max(10),
      sector: z.string().trim().max(60),
      commitment: z.enum(COMMITMENTS),
      active: z.boolean(),
    })
    .safeParse(input);
  if (!p.success) return invalid();
  const v = p.data;
  return call(
    "save_cofounder_profile",
    {
      p_headline: v.headline,
      p_bio: v.bio,
      p_skills: v.skills,
      p_sector: v.sector,
      p_commitment: v.commitment,
      p_active: v.active,
    },
    ["/hub/cofounders"],
  );
}

export async function applyInvestor(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z
    .object({
      firm: z.string().trim().min(2).max(120),
      bio: z.string().trim().max(2000),
      min: z.number().int().min(0).nullable(),
      max: z.number().int().min(0).nullable(),
      sectors: z.array(z.string().trim().min(1).max(40)).max(10),
      stages: z.array(z.enum(STAGES)),
      website: optionalHttps,
    })
    .safeParse(input);
  if (!p.success) return invalid();
  const v = p.data;
  return call(
    "apply_investor",
    {
      p_firm: v.firm,
      p_bio: v.bio,
      p_min: v.min,
      p_max: v.max,
      p_sectors: v.sectors,
      p_stages: v.stages,
      p_website: v.website,
    },
    ["/hub/investors"],
  );
}

export async function sendIntro(input: unknown): Promise<ActionResult<string>> {
  const p = z
    .object({
      kind: z.enum(["cofounder", "investor"]),
      toUserId: id,
      startupId: id.nullable(),
      message: z.string().trim().min(10).max(1500),
    })
    .safeParse(input);
  if (!p.success) return invalid();
  return call<string>(
    "send_intro",
    {
      p_kind: p.data.kind,
      p_to: p.data.toUserId,
      p_startup: p.data.startupId,
      p_message: p.data.message,
    },
    ["/hub/intros"],
  );
}

export async function respondIntro(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z.object({ id, accept: z.boolean() }).safeParse(input);
  if (!p.success) return invalid();
  return call("respond_intro", { p_id: p.data.id, p_accept: p.data.accept }, [
    "/hub/intros",
  ]);
}

export async function adminSaveResource(
  input: unknown,
): Promise<ActionResult<string>> {
  await requirePlatformRole(["admin", "moderator"]);
  const p = z
    .object({
      id: id.nullable(),
      slug: z
        .string()
        .trim()
        .regex(/^[a-z0-9][a-z0-9-]{2,80}$/),
      kind: z.enum(RESOURCE_KINDS),
      title: bilingual,
      summary: bilingual,
      body: bilingual,
      tags: z.array(z.string().trim().min(1).max(30)).max(8),
      published: z.boolean(),
    })
    .safeParse(input);
  if (!p.success) return invalid();
  const v = p.data;
  return call<string>(
    "admin_save_resource",
    {
      p_id: v.id,
      p_slug: v.slug,
      p_kind: v.kind,
      p_title: v.title,
      p_summary: v.summary,
      p_body: v.body,
      p_tags: v.tags,
      p_published: v.published,
    },
    ["/hub", "/admin/hub"],
  );
}

export async function adminSaveFunding(
  input: unknown,
): Promise<ActionResult<string>> {
  await requirePlatformRole(["admin", "moderator"]);
  const p = z
    .object({
      id: id.nullable(),
      kind: z.enum(FUNDING_KINDS),
      organization: z.string().trim().min(2).max(160),
      title: bilingual,
      description: bilingual,
      min: z.number().int().min(0).nullable(),
      max: z.number().int().min(0).nullable(),
      deadline: z.iso.date().nullable(),
      link: https,
      sectors: z.array(z.string().trim().min(1).max(40)).max(10),
      published: z.boolean(),
    })
    .safeParse(input);
  if (!p.success) return invalid();
  const v = p.data;
  return call<string>(
    "admin_save_funding",
    {
      p_id: v.id,
      p_kind: v.kind,
      p_org: v.organization,
      p_title: v.title,
      p_desc: v.description,
      p_min: v.min,
      p_max: v.max,
      p_currency: "XAF",
      p_deadline: v.deadline,
      p_link: v.link,
      p_sectors: v.sectors,
      p_published: v.published,
    },
    ["/hub/funding", "/admin/hub"],
  );
}

export async function adminSetStartupStatus(
  input: unknown,
): Promise<ActionResult<null>> {
  await requirePlatformRole(["admin", "moderator"]);
  const p = z
    .object({
      id,
      status: z.enum(["published", "hidden"]),
      reason: z.string().trim().max(500),
    })
    .safeParse(input);
  if (!p.success) return invalid();
  return call(
    "admin_set_startup_status",
    { p_id: p.data.id, p_status: p.data.status, p_reason: p.data.reason },
    ["/hub/startups", "/admin/hub"],
  );
}

export async function adminDecideInvestor(
  input: unknown,
): Promise<ActionResult<null>> {
  await requirePlatformRole(["admin", "moderator"]);
  const p = z.object({ userId: id, verify: z.boolean() }).safeParse(input);
  if (!p.success) return invalid();
  return call(
    "admin_decide_investor",
    { p_user: p.data.userId, p_verify: p.data.verify },
    ["/admin/hub", "/hub/investors"],
  );
}
