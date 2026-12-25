"use server";

import { revalidatePath } from "next/cache";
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
import {
  MAX_CV_BYTES,
  MIME_BY_KIND,
  detectDocumentKind,
  sanitizeFilename,
} from "@/lib/files";
import { fail, ok, type ActionResult } from "@/lib/result";
import { authedContext, mapDbError } from "../auth/action-context";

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

/** CV upload. Parsing arrives with the AI phase; for now it is stored privately. */
export async function uploadCv(
  formData: FormData,
): Promise<ActionResult<{ name: string }>> {
  const file = formData.get("cv");
  if (!(file instanceof File) || file.size === 0)
    return fail("invalid_input", "No file");
  if (file.size > MAX_CV_BYTES) return fail("file_too_large", "File too large");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { supabase, user } = ctx;

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = detectDocumentKind(bytes);
  if (!kind) return fail("file_type", "Unsupported file type");

  const safe = sanitizeFilename(file.name);
  const path = `${user.id}/cv-${crypto.randomUUID()}-${safe}`;
  const { error: upErr } = await supabase.storage
    .from("documents")
    .upload(path, bytes, {
      contentType: MIME_BY_KIND[kind],
      upsert: false,
    });
  if (upErr) return fail("upload_failed", upErr.message);

  const { error } = await supabase.from("documents").insert({
    user_id: user.id,
    kind: "cv",
    storage_path: path,
    original_name: safe,
    mime_type: MIME_BY_KIND[kind],
    size_bytes: bytes.byteLength,
  });
  if (error) {
    await supabase.storage.from("documents").remove([path]);
    return mapDbError(error);
  }
  const e = await advance(ctx, 6);
  if (e) return mapDbError(e);
  return ok({ name: safe });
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
