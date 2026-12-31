"use server";

import { revalidatePath } from "next/cache";
import {
  createOrgSchema,
  inviteSchema,
  memberRoleSchema,
  orgSettingsSchema,
} from "@/features/orgs/schemas";
import {
  IMAGE_EXT,
  IMAGE_MIME,
  MAX_LOGO_BYTES,
  MAX_VERIFICATION_BYTES,
  VERIFICATION_MIME,
  detectImageKind,
  detectVerificationKind,
  sanitizeFilename,
} from "@/lib/files";
import { normalizePhone } from "@/lib/phone";
import { fail, ok, type ActionResult } from "@/lib/result";
import { z } from "zod";
import { authedContext, mapDbError } from "../auth/action-context";

export async function createOrganization(
  input: unknown,
): Promise<ActionResult<{ slug: string }>> {
  const parsed = createOrgSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid organization");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("create_organization", {
    p_name: parsed.data.name,
    p_type: parsed.data.type,
    p_country: "CM",
    p_city: parsed.data.city ?? undefined,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok({ slug: String(data.slug) });
}

export async function updateOrganization(
  orgId: string,
  input: unknown,
): Promise<ActionResult<null>> {
  if (!z.uuid().safeParse(orgId).success)
    return fail("invalid_input", "Invalid organization");
  const parsed = orgSettingsSchema.safeParse(input);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message;
    return fail(
      msg === "invalid_website" || msg === "invalid_email"
        ? msg
        : "invalid_input",
      "Invalid settings",
    );
  }
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase
    .from("organizations")
    .update(parsed.data)
    .eq("id", orgId)
    .select("id");
  if (error) return mapDbError(error);
  if (!data?.length) return fail("forbidden", "Not allowed");
  revalidatePath("/", "layout");
  return ok(null);
}

export async function inviteMember(
  input: unknown,
): Promise<ActionResult<{ token: string }>> {
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success)
    return fail("invalid_contact", "Provide an email or a phone number");
  const { orgId, role } = parsed.data;
  let email: string | null = null;
  let phone: string | null = null;
  if (parsed.data.email) {
    const e = z.email().safeParse(parsed.data.email.toLowerCase());
    if (!e.success) return fail("invalid_email", "Invalid email");
    email = e.data;
  } else if (parsed.data.phone) {
    phone = normalizePhone(parsed.data.phone);
    if (!phone) return fail("invalid_phone", "Invalid phone");
  }
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase
    .from("organization_invites")
    .insert({ org_id: orgId, email, phone, role, invited_by: ctx.user.id })
    .select("token")
    .single();
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok({ token: data.token });
}

export async function revokeInvite(
  inviteId: string,
): Promise<ActionResult<null>> {
  if (!z.uuid().safeParse(inviteId).success)
    return fail("invalid_input", "Invalid invite");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("organization_invites")
    .delete()
    .eq("id", inviteId);
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}

export async function changeMemberRole(input: {
  orgId: string;
  userId: string;
  role: string;
}): Promise<ActionResult<null>> {
  const parsed = z
    .object({ orgId: z.uuid(), userId: z.uuid(), role: memberRoleSchema })
    .safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid role");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase
    .from("organization_members")
    .update({ role: parsed.data.role })
    .eq("org_id", parsed.data.orgId)
    .eq("user_id", parsed.data.userId)
    .select("user_id");
  if (error) return mapDbError(error);
  if (!data?.length) return fail("forbidden", "Not allowed");
  revalidatePath("/", "layout");
  return ok(null);
}

export async function removeMember(input: {
  orgId: string;
  userId: string;
}): Promise<ActionResult<{ left: boolean }>> {
  const parsed = z
    .object({ orgId: z.uuid(), userId: z.uuid() })
    .safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid member");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase
    .from("organization_members")
    .delete()
    .eq("org_id", parsed.data.orgId)
    .eq("user_id", parsed.data.userId)
    .select("user_id");
  if (error) return mapDbError(error);
  if (!data?.length) return fail("forbidden", "Not allowed");
  revalidatePath("/", "layout");
  return ok({ left: parsed.data.userId === ctx.user.id });
}

export async function acceptInvite(
  token: string,
): Promise<ActionResult<{ slug: string }>> {
  if (!/^[0-9a-f]{20,80}$/.test(token))
    return fail("invite_not_found", "Invalid invite");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("accept_org_invite", {
    p_token: token,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok({ slug: data });
}

export async function submitVerification(
  formData: FormData,
): Promise<ActionResult<null>> {
  const orgId = formData.get("orgId");
  if (typeof orgId !== "string" || !z.uuid().safeParse(orgId).success)
    return fail("invalid_input", "Invalid organization");
  const files = formData
    .getAll("files")
    .filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length < 1 || files.length > 5)
    return fail("file_count", "Upload 1 to 5 documents");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { supabase } = ctx;

  const uploaded: string[] = [];
  for (const file of files) {
    if (file.size > MAX_VERIFICATION_BYTES) {
      await supabase.storage.from("verification-docs").remove(uploaded);
      return fail("file_too_large", "File too large");
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = detectVerificationKind(bytes);
    if (!kind) {
      await supabase.storage.from("verification-docs").remove(uploaded);
      return fail("file_type", "Unsupported file type");
    }
    const path = `${orgId}/${crypto.randomUUID()}-${sanitizeFilename(file.name)}`;
    const { error } = await supabase.storage
      .from("verification-docs")
      .upload(path, bytes, {
        contentType: VERIFICATION_MIME[kind],
        upsert: false,
      });
    if (error) {
      await supabase.storage.from("verification-docs").remove(uploaded);
      return fail("upload_failed", error.message);
    }
    uploaded.push(path);
  }

  const { error } = await supabase.rpc("submit_verification_request", {
    p_org: orgId,
    p_documents: uploaded,
  });
  if (error) {
    await supabase.storage.from("verification-docs").remove(uploaded);
    return mapDbError(error);
  }
  revalidatePath("/", "layout");
  return ok(null);
}

/** Points the organisation at a new logo (or none) and deletes the previous file. Owners and admins only (RLS). */
async function setLogo(
  ctx: Extract<Awaited<ReturnType<typeof authedContext>>, { ok: true }>,
  orgId: string,
  path: string | null,
): Promise<ActionResult<null>> {
  const { data: prev } = await ctx.supabase
    .from("organizations")
    .select("logo_path")
    .eq("id", orgId)
    .maybeSingle();
  const { data, error } = await ctx.supabase
    .from("organizations")
    .update({ logo_path: path })
    .eq("id", orgId)
    .select("id");
  if (error || !data?.length) {
    if (path) await ctx.supabase.storage.from("org-assets").remove([path]);
    return error ? mapDbError(error) : fail("forbidden", "Not allowed");
  }
  if (prev?.logo_path)
    await ctx.supabase.storage.from("org-assets").remove([prev.logo_path]);
  revalidatePath("/", "layout");
  return ok(null);
}

export async function uploadOrgLogo(
  orgId: string,
  formData: FormData,
): Promise<ActionResult<null>> {
  if (!z.uuid().safeParse(orgId).success)
    return fail("invalid_input", "Invalid organization");
  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0)
    return fail("invalid_input", "No file");
  if (file.size > MAX_LOGO_BYTES)
    return fail("file_too_large", "File too large");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = detectImageKind(bytes);
  if (!kind) return fail("file_type", "Unsupported file type");
  const path = `${orgId}/${crypto.randomUUID()}.${IMAGE_EXT[kind]}`;
  const { error } = await ctx.supabase.storage
    .from("org-assets")
    .upload(path, bytes, { contentType: IMAGE_MIME[kind] });
  if (error) return fail("upload_failed", error.message);
  return setLogo(ctx, orgId, path);
}

export async function removeOrgLogo(
  orgId: string,
): Promise<ActionResult<null>> {
  if (!z.uuid().safeParse(orgId).success)
    return fail("invalid_input", "Invalid organization");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  return setLogo(ctx, orgId, null);
}
