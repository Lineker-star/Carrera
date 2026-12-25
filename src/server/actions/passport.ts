"use server";

import { revalidatePath } from "next/cache";
import {
  attestationSchema,
  credentialVisibilitySchema,
  educationSchema,
  endorseSchema,
  experienceSchema,
  handleSchema,
  idSchema,
  portfolioSchema,
  recommendSchema,
  respondRecommendationSchema,
  revokeSchema,
  skillLevelSchema,
  visibilitySchema,
} from "@/features/passport/schemas";
import {
  IMAGE_EXT,
  IMAGE_MIME,
  MAX_AVATAR_BYTES,
  MAX_PORTFOLIO_BYTES,
  MIME_BY_KIND,
  detectDocumentKind,
  detectImageKind,
} from "@/lib/files";
import { fail, ok, type ActionResult } from "@/lib/result";
import { createAdminClient } from "../admin/client";
import { authedContext, mapDbError } from "../auth/action-context";
import { issueCredential } from "../credentials/issue";

const done = <T>(data: T): ActionResult<T> => {
  revalidatePath("/", "layout");
  return ok(data);
};

// ------------------------------------------------------------------ profile
export async function setHandle(
  input: unknown,
): Promise<ActionResult<{ handle: string }>> {
  const parsed = handleSchema.safeParse(input);
  if (!parsed.success) return fail("handle_invalid", "Invalid handle");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("profiles")
    .update({ handle: parsed.data.handle })
    .eq("id", ctx.user.id);
  if (error)
    return error.code === "23505"
      ? fail("handle_taken", "Handle taken")
      : mapDbError(error);
  return done({ handle: parsed.data.handle });
}

export async function saveVisibility(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = visibilitySchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid settings");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data: profile } = await ctx.supabase
    .from("profiles")
    .select("handle")
    .eq("id", ctx.user.id)
    .single();
  if (parsed.data.profile === "public" && !profile?.handle)
    return fail("handle_required", "Choose a handle first");
  const { error } = await ctx.supabase
    .from("profiles")
    .update({
      visibility: {
        profile: parsed.data.profile,
        ...parsed.data.sections,
        views: parsed.data.browse_private ? "private" : "public",
      },
      open_to_work: parsed.data.open_to_work,
    })
    .eq("id", ctx.user.id);
  if (error) return mapDbError(error);
  return done(null);
}

export async function uploadAvatar(
  formData: FormData,
): Promise<ActionResult<null>> {
  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0)
    return fail("invalid_input", "No file");
  if (file.size > MAX_AVATAR_BYTES)
    return fail("file_too_large", "File too large");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = detectImageKind(bytes);
  if (!kind) return fail("file_type", "Unsupported file type");
  const path = `${ctx.user.id}/${crypto.randomUUID()}.${IMAGE_EXT[kind]}`;
  const { error: up } = await ctx.supabase.storage
    .from("avatars")
    .upload(path, bytes, { contentType: IMAGE_MIME[kind] });
  if (up) return fail("upload_failed", up.message);
  const { data: prev } = await ctx.supabase
    .from("profiles")
    .select("avatar_path")
    .eq("id", ctx.user.id)
    .single();
  const { error } = await ctx.supabase
    .from("profiles")
    .update({ avatar_path: path })
    .eq("id", ctx.user.id);
  if (error) return mapDbError(error);
  if (prev?.avatar_path)
    await ctx.supabase.storage.from("avatars").remove([prev.avatar_path]);
  return done(null);
}

// ------------------------------------------------------------------- skills
export async function setSkillLevel(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = skillLevelSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid level");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase
    .from("user_skills")
    .update({ level: parsed.data.level })
    .eq("user_id", ctx.user.id)
    .eq("skill_id", parsed.data.skillId)
    .select("skill_id");
  if (error) return mapDbError(error);
  if (!data?.length)
    return fail("forbidden", "Verified skills cannot be edited");
  return done(null);
}

// ------------------------------------------------------- experience/education
export async function saveExperience(
  id: string | null,
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = experienceSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid experience");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const res = id
    ? await ctx.supabase
        .from("experiences")
        .update(parsed.data)
        .eq("id", id)
        .eq("user_id", ctx.user.id)
    : await ctx.supabase
        .from("experiences")
        .insert({ ...parsed.data, user_id: ctx.user.id });
  if (res.error) return mapDbError(res.error);
  return done(null);
}

export async function deleteExperience(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid id");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("experiences")
    .delete()
    .eq("id", parsed.data.id)
    .eq("user_id", ctx.user.id);
  if (error) return mapDbError(error);
  return done(null);
}

export async function saveEducation(
  id: string | null,
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = educationSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid education");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const res = id
    ? await ctx.supabase
        .from("educations")
        .update(parsed.data)
        .eq("id", id)
        .eq("user_id", ctx.user.id)
    : await ctx.supabase
        .from("educations")
        .insert({ ...parsed.data, user_id: ctx.user.id });
  if (res.error) return mapDbError(res.error);
  return done(null);
}

export async function deleteEducation(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid id");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("educations")
    .delete()
    .eq("id", parsed.data.id)
    .eq("user_id", ctx.user.id);
  if (error) return mapDbError(error);
  return done(null);
}

// ---------------------------------------------------------------- portfolio
export async function uploadPortfolioMedia(
  formData: FormData,
): Promise<ActionResult<{ path: string }>> {
  const file = formData.get("media");
  if (!(file instanceof File) || file.size === 0)
    return fail("invalid_input", "No file");
  if (file.size > MAX_PORTFOLIO_BYTES)
    return fail("file_too_large", "File too large");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const image = detectImageKind(bytes);
  const doc = image ? null : detectDocumentKind(bytes);
  if (!image && doc !== "pdf")
    return fail("file_type", "Unsupported file type");
  const ext = image ? IMAGE_EXT[image] : "pdf";
  const path = `${ctx.user.id}/${crypto.randomUUID()}.${ext}`;
  const { error } = await ctx.supabase.storage
    .from("portfolio-media")
    .upload(path, bytes, {
      contentType: image ? IMAGE_MIME[image] : MIME_BY_KIND.pdf,
    });
  if (error) return fail("upload_failed", error.message);
  return ok({ path });
}

export async function savePortfolioItem(
  id: string | null,
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = portfolioSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid portfolio item");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const res = id
    ? await ctx.supabase
        .from("portfolio_items")
        .update(parsed.data)
        .eq("id", id)
        .eq("user_id", ctx.user.id)
    : await ctx.supabase
        .from("portfolio_items")
        .insert({ ...parsed.data, user_id: ctx.user.id });
  if (res.error) return mapDbError(res.error);
  return done(null);
}

export async function deletePortfolioItem(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid id");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data } = await ctx.supabase
    .from("portfolio_items")
    .select("media_paths")
    .eq("id", parsed.data.id)
    .eq("user_id", ctx.user.id)
    .maybeSingle();
  const { error } = await ctx.supabase
    .from("portfolio_items")
    .delete()
    .eq("id", parsed.data.id)
    .eq("user_id", ctx.user.id);
  if (error) return mapDbError(error);
  if (data?.media_paths?.length)
    await ctx.supabase.storage.from("portfolio-media").remove(data.media_paths);
  return done(null);
}

// ------------------------------------------------------------- endorsements
export async function endorseSkill(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = endorseSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid endorsement");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("endorse_skill", {
    p_user: parsed.data.userId,
    p_skill: parsed.data.skillId,
    p_comment: parsed.data.comment,
  });
  if (error)
    return error.code === "23505"
      ? fail("conflict", "Already endorsed")
      : mapDbError(error);
  return done(null);
}

export async function retractEndorsement(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = endorseSchema
    .pick({ userId: true, skillId: true })
    .safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid endorsement");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("endorsements")
    .delete()
    .eq("endorser_id", ctx.user.id)
    .eq("user_id", parsed.data.userId)
    .eq("skill_id", parsed.data.skillId);
  if (error) return mapDbError(error);
  return done(null);
}

// -------------------------------------------------------------- credentials
export async function setCredentialVisibility(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = credentialVisibilitySchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid input");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("credentials")
    .update({ is_public: parsed.data.isPublic })
    .eq("verification_code", parsed.data.code)
    .eq("user_id", ctx.user.id);
  if (error) return mapDbError(error);
  return done(null);
}

/** Verified organizations attest a person's achievement (e.g. a training centre). */
export async function issueAttestation(
  input: unknown,
): Promise<ActionResult<{ code: string }>> {
  const parsed = attestationSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid attestation");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { orgId, handle, titleEn, titleFr, skillIds } = parsed.data;

  const { data: member } = await ctx.supabase
    .from("organization_members")
    .select("role, organizations(id, name, verification)")
    .eq("org_id", orgId)
    .eq("user_id", ctx.user.id)
    .not("accepted_at", "is", null)
    .maybeSingle();
  if (
    !member ||
    !["owner", "admin"].includes(member.role) ||
    !member.organizations
  )
    return fail("forbidden", "Not allowed");
  if (member.organizations.verification !== "verified")
    return fail("org_not_verified", "Organization is not verified");

  const admin = createAdminClient();
  const { data: holder } = await admin
    .from("profiles")
    .select("id")
    .eq("handle", handle)
    .is("deleted_at", null)
    .maybeSingle();
  if (!holder) return fail("not_found", "Person not found");

  const res = await issueCredential({
    userId: holder.id,
    type: "org_attestation",
    title: { en: titleEn, fr: titleFr },
    issuerName: member.organizations.name,
    issuerOrgId: orgId,
  });
  if (!res.ok) return res;
  if (skillIds.length) {
    // Employer/institution-verified skills (locked from self-editing by RLS).
    const rows = skillIds.map((skill_id) => ({
      user_id: holder.id,
      skill_id,
      level: 4,
      source: "org_verified" as const,
      verified_by_org: orgId,
    }));
    await admin
      .from("user_skills")
      .upsert(rows, { onConflict: "user_id,skill_id" });
  }
  return done(res.data);
}

export async function revokeCredential(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = revokeSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid input");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("revoke_credential", {
    p_code: parsed.data.code,
    p_reason: parsed.data.reason,
  });
  if (error) return mapDbError(error);
  return done(null);
}

// ---------------------------------------------------------- recommendations
export async function writeRecommendation(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = recommendSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid recommendation");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("write_recommendation", {
    p_recipient: parsed.data.userId,
    p_relationship: parsed.data.relationship,
    p_body: parsed.data.body,
  });
  if (error) return mapDbError(error);
  return done(null);
}

export async function respondRecommendation(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = respondRecommendationSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid request");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("respond_recommendation", {
    p_id: parsed.data.id,
    p_visible: parsed.data.visible,
  });
  if (error) return mapDbError(error);
  return done(null);
}

export async function deleteRecommendation(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid request");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("recommendations")
    .delete()
    .eq("id", parsed.data.id);
  if (error) return mapDbError(error);
  return done(null);
}
