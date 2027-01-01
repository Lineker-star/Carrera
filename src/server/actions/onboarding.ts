"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { LEGAL_VERSION } from "@/lib/legal";
import { getLocale } from "next-intl/server";
import {
  goalsSchema,
  languageSchema,
  locationSchema,
  personasSchema,
  skillIdSchema,
  skillQuerySchema,
  stepSchema,
} from "@/features/onboarding/schemas";
import {
  MAX_ONBOARDING_SKILLS,
  ONBOARDING_TOTAL,
} from "@/features/onboarding/constants";
import { fail, ok, type ActionResult } from "@/lib/result";
import { authedContext, mapDbError } from "../auth/action-context";
import { saveCv } from "../uploads";

type Ctx = Extract<Awaited<ReturnType<typeof authedContext>>, { ok: true }>;

/** Marks a step as reached (never moves the pointer backwards). */
async function advance({ supabase, user }: Ctx, step: number) {
  const { data } = await supabase
    .from("profiles")
    .select("onboarding_step")
    .eq("id", user.id)
    .single();
  if ((data?.onboarding_step ?? 0) >= step) return null;
  const { error } = await supabase
    .from("profiles")
    .update({ onboarding_step: step })
    .eq("id", user.id);
  return error;
}

export async function saveLanguage(
  input: unknown,
): Promise<ActionResult<{ locale: "fr" | "en" }>> {
  const parsed = languageSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid language");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("profiles")
    .update({ locale: parsed.data.locale })
    .eq("id", ctx.user.id);
  if (error) return mapDbError(error);
  // append-only consent log: one acceptance per document version
  const { data: known } = await ctx.supabase
    .from("consents")
    .select("kind")
    .eq("user_id", ctx.user.id)
    .eq("version", LEGAL_VERSION)
    .eq("granted", true)
    .in("kind", ["terms", "privacy"]);
  const have = new Set((known ?? []).map((c) => c.kind));
  const missing = (["terms", "privacy"] as const).filter((k) => !have.has(k));
  if (missing.length) {
    const { error: consentErr } = await ctx.supabase.from("consents").insert(
      missing.map((kind) => ({
        user_id: ctx.user.id,
        kind,
        version: LEGAL_VERSION,
        granted: true,
      })),
    );
    if (consentErr) return mapDbError(consentErr);
  }
  const e = await advance(ctx, 1);
  if (e) return mapDbError(e);
  return ok({ locale: parsed.data.locale });
}

export async function savePersonas(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = personasSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Choose at least one");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { supabase, user } = ctx;
  const wanted = new Set<string>(parsed.data.personas);
  const { data: current, error: readErr } = await supabase
    .from("user_personas")
    .select("persona")
    .eq("user_id", user.id);
  if (readErr) return mapDbError(readErr);
  const have = new Set((current ?? []).map((p) => p.persona as string));
  const toAdd = [...wanted].filter((p) => !have.has(p));
  // `instructor` is granted elsewhere; never removed here.
  const toRemove = [...have].filter(
    (p) => !wanted.has(p) && p !== "instructor",
  );
  if (toAdd.length) {
    const { error } = await supabase.from("user_personas").insert(
      toAdd.map((persona) => ({
        user_id: user.id,
        persona: persona as never,
      })),
    );
    if (error) return mapDbError(error);
  }
  if (toRemove.length) {
    const { error } = await supabase
      .from("user_personas")
      .delete()
      .eq("user_id", user.id)
      .in("persona", toRemove as never[]);
    if (error) return mapDbError(error);
  }
  const e = await advance(ctx, 2);
  if (e) return mapDbError(e);
  return ok(null);
}

export async function saveLocation(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = locationSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid location");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("profiles")
    .update({
      region: parsed.data.region,
      city: parsed.data.city,
      country_code: "CM",
    })
    .eq("id", ctx.user.id);
  if (error) return mapDbError(error);
  const e = await advance(ctx, 3);
  if (e) return mapDbError(e);
  return ok(null);
}

export type SkillHit = {
  id: string;
  slug: string;
  name: { en: string; fr: string };
};

export async function searchSkillsAction(
  input: unknown,
): Promise<ActionResult<SkillHit[]>> {
  const parsed = skillQuerySchema.safeParse(input);
  if (!parsed.success) return ok([]);
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("search_skills", {
    p_query: parsed.data.query,
    p_limit: 8,
  });
  if (error) return mapDbError(error);
  return ok(
    (data ?? []).map((s) => ({
      id: s.id,
      slug: s.slug,
      name: s.name as SkillHit["name"],
    })),
  );
}

export async function addSkill(input: unknown): Promise<ActionResult<null>> {
  const parsed = skillIdSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid skill");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { supabase, user } = ctx;
  const { count } = await supabase
    .from("user_skills")
    .select("skill_id", { count: "exact", head: true })
    .eq("user_id", user.id);
  if ((count ?? 0) >= MAX_ONBOARDING_SKILLS)
    return fail("skill_limit", "Too many skills");
  const { error } = await supabase
    .from("user_skills")
    .insert({ user_id: user.id, skill_id: parsed.data.skillId });
  if (error && error.code !== "23505") return mapDbError(error);
  return ok(null);
}

export async function removeSkill(input: unknown): Promise<ActionResult<null>> {
  const parsed = skillIdSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid skill");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("user_skills")
    .delete()
    .eq("user_id", ctx.user.id)
    .eq("skill_id", parsed.data.skillId);
  if (error) return mapDbError(error);
  return ok(null);
}

export async function saveGoals(input: unknown): Promise<ActionResult<null>> {
  const parsed = goalsSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Choose at least one goal");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("profiles")
    .update({ goals: parsed.data.goals })
    .eq("id", ctx.user.id);
  if (error) return mapDbError(error);
  const e = await advance(ctx, 5);
  if (e) return mapDbError(e);
  return ok(null);
}

/** Skip / continue past a step without saving anything. */
export async function reachStep(input: unknown): Promise<ActionResult<null>> {
  const parsed = stepSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid step");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const e = await advance(ctx, parsed.data.step);
  if (e) return mapDbError(e);
  return ok(null);
}

/** Registers a CV the browser already sent to the member's folder. */
export async function uploadCv(
  input: unknown,
): Promise<ActionResult<{ name: string }>> {
  const parsed = z.object({ path: z.string().max(300) }).safeParse(input);
  if (!parsed.success) return fail("invalid_input", "No file");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const res = await saveCv(ctx, parsed.data.path);
  if (!res.ok) return res;
  const e = await advance(ctx, 6);
  if (e) return mapDbError(e);
  return ok({ name: res.data.name });
}

/** Finishes the wizard and sends the user to their destination. */
export async function completeOnboarding(): Promise<ActionResult<null>> {
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const e = await advance(ctx, ONBOARDING_TOTAL);
  if (e) return mapDbError(e);
  revalidatePath("/", "layout");
  const locale = await getLocale();
  redirect({ href: "/dashboard", locale });
  return ok(null);
}
