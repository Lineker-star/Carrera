"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import {
  idOnlySchema,
  listingToggleSchema,
  partnerCourseSchema,
  partnerJobSchema,
} from "@/features/partners/admin-schemas";
import { partnerUrl } from "@/lib/partners";
import { fail, ok, type ActionResult } from "@/lib/result";
import { auditAdmin } from "../admin/loose";
import { authedContext, mapDbError } from "../auth/action-context";
import { getPlatformRoles } from "../auth/guards";
import { syncAcadexxa } from "../partners/acadexxa";
import { syncOneVillage } from "../partners/onevillage";

/** Signed-in platform admin with an RLS-bound client; the database policies enforce the role again. */
async function adminContext() {
  const ctx = await authedContext();
  if (!ctx.ok) return ctx;
  const roles = await getPlatformRoles(ctx.user.id);
  if (!roles.includes("admin"))
    return { ok: false as const, error: fail("forbidden", "Admins only") };
  return {
    ok: true as const,
    user: ctx.user,
    db: ctx.supabase as unknown as SupabaseClient,
  };
}

function refresh() {
  revalidatePath("/", "layout");
}

/** Posts a job that candidates apply for on One Village. */
export async function addPartnerJob(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = partnerJobSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid job");
  const ctx = await adminContext();
  if (!ctx.ok) return ctx.error;
  const d = parsed.data;
  const { data, error } = await ctx.db
    .from("partner_listings")
    .insert({
      provider: "onevillage",
      kind: "job",
      slug: crypto.randomUUID(),
      url: d.url,
      title: d.title,
      employer: d.employer,
      city: d.city,
      job_type: d.jobType,
      summary: d.summary ?? null,
      closes_on: d.closesOn ?? null,
      source: "admin",
      created_by: ctx.user.id,
    })
    .select("id")
    .single();
  if (error || !data) return mapDbError(error ?? { message: "insert_failed" });
  await auditAdmin(ctx.user.id, "partner.job.add", {
    id: data.id,
    title: d.title,
    employer: d.employer,
  });
  refresh();
  return ok({ id: String(data.id) });
}

/** Shows or hides a partner listing (jobs and synced services). */
export async function setListingActive(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = listingToggleSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid request");
  const ctx = await adminContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.db
    .from("partner_listings")
    .update({ active: parsed.data.value })
    .eq("id", parsed.data.id);
  if (error) return mapDbError(error);
  await auditAdmin(ctx.user.id, "partner.listing.toggle", parsed.data);
  refresh();
  return ok(null);
}

/** Permanently deletes a listing an admin created by hand. Synced rows can only be hidden. */
export async function deleteAdminListing(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = idOnlySchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid request");
  const ctx = await adminContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.db
    .from("partner_listings")
    .delete()
    .eq("id", parsed.data.id)
    .eq("source", "admin");
  if (error) return mapDbError(error);
  await auditAdmin(ctx.user.id, "partner.listing.delete", parsed.data);
  refresh();
  return ok(null);
}

/** Adds an ACADEXXA course by URL or slug, with the details the admin typed in. */
export async function addPartnerCourse(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = partnerCourseSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid course");
  const ctx = await adminContext();
  if (!ctx.ok) return ctx.error;
  const d = parsed.data;
  const url = new URL(partnerUrl("acadexxa", `/courses/${d.course}`));
  url.search = "";
  const { error } = await ctx.db.from("partner_courses").upsert(
    {
      provider: "acadexxa",
      slug: d.course,
      url: url.toString(),
      title: d.title,
      title_enriched: true,
      level: d.level ?? null,
      domain: d.domain ?? null,
      source: "admin",
      created_by: ctx.user.id,
      active: true,
      hidden: false,
    },
    { onConflict: "provider,slug" },
  );
  if (error) return mapDbError(error);
  await auditAdmin(ctx.user.id, "partner.course.add", {
    slug: d.course,
    title: d.title,
  });
  refresh();
  return ok(null);
}

/** Hides or shows a partner course on the public catalogue (sync never overrides this). */
export async function setPartnerCourseHidden(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = listingToggleSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid request");
  const ctx = await adminContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.db
    .from("partner_courses")
    .update({ hidden: parsed.data.value })
    .eq("id", parsed.data.id);
  if (error) return mapDbError(error);
  await auditAdmin(ctx.user.id, "partner.course.hide", parsed.data);
  refresh();
  return ok(null);
}

/** Runs both partner syncs now instead of waiting for the daily job. */
export async function syncPartnersNow(): Promise<
  ActionResult<{ courses: number; services: number }>
> {
  const ctx = await adminContext();
  if (!ctx.ok) return ctx.error;
  const [a, o] = await Promise.allSettled([syncAcadexxa(), syncOneVillage()]);
  if (a.status === "rejected" && o.status === "rejected")
    return fail("sync_failed", "Both partner syncs failed");
  await auditAdmin(ctx.user.id, "partner.sync", {
    acadexxa: a.status,
    onevillage: o.status,
  });
  refresh();
  return ok({
    courses: a.status === "fulfilled" ? a.value.added : 0,
    services: o.status === "fulfilled" ? o.value.added : 0,
  });
}
