"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { jobSchema, jobSkillsSchema } from "@/features/jobs/schemas";
import { fail, ok, type ActionResult } from "@/lib/result";
import { sweepUnusedFilesAfter } from "../admin/unused-files";
import { authedContext, mapDbError } from "../auth/action-context";

const done = <T>(data: T): ActionResult<T> => {
  revalidatePath("/", "layout");
  return ok(data);
};

function row(v: z.output<typeof jobSchema>) {
  return {
    title: v.title,
    description: v.description,
    responsibilities: v.responsibilities,
    requirements: v.requirements,
    type: v.type,
    workplace: v.workplace,
    region: v.region,
    city: v.city,
    salary_min_minor: v.salary_min_minor,
    salary_max_minor: v.salary_max_minor,
    salary_period: v.salary_period,
    salary_visible: v.salary_visible,
    experience_level: v.experience_level,
    education_level: v.education_level,
    openings: v.openings,
    apply_method: v.apply_method,
    apply_url: v.apply_method === "platform" ? null : v.apply_url,
    screening_questions: v.screening_questions,
    expires_at: new Date(
      Date.now() + v.expires_days * 86_400_000,
    ).toISOString(),
  };
}

export async function createJob(
  orgId: string,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = jobSchema.safeParse(input);
  if (!z.uuid().safeParse(orgId).success || !parsed.success)
    return fail("invalid_input", "Invalid job");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase
    .from("jobs")
    .insert({ ...row(parsed.data), org_id: orgId, posted_by: ctx.user.id })
    .select("id")
    .single();
  if (error) return mapDbError(error);
  return done({ id: data.id });
}

export async function updateJob(
  jobId: string,
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = jobSchema.safeParse(input);
  if (!z.uuid().safeParse(jobId).success || !parsed.success)
    return fail("invalid_input", "Invalid job");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error, data } = await ctx.supabase
    .from("jobs")
    .update(row(parsed.data))
    .eq("id", jobId)
    .select("id");
  if (error) return mapDbError(error);
  if (!data?.length) return fail("forbidden", "Not allowed");
  return done(null);
}

export async function setJobSkills(
  jobId: string,
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = jobSkillsSchema.safeParse(input);
  if (!z.uuid().safeParse(jobId).success || !parsed.success)
    return fail("invalid_input", "Invalid skills");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const del = await ctx.supabase
    .from("job_skills")
    .delete()
    .eq("job_id", jobId);
  if (del.error) return mapDbError(del.error);
  if (parsed.data.length) {
    const ins = await ctx.supabase.from("job_skills").insert(
      parsed.data.map((s) => ({
        job_id: jobId,
        skill_id: s.skillId,
        required: s.required,
        min_level: s.minLevel,
      })),
    );
    if (ins.error) return mapDbError(ins.error);
  }
  return done(null);
}

export async function submitJob(
  jobId: string,
): Promise<ActionResult<{ status: string }>> {
  if (!z.uuid().safeParse(jobId).success)
    return fail("invalid_input", "Invalid job");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("submit_job", {
    p_job: jobId,
  });
  if (error) return mapDbError(error);
  return done({ status: data });
}

export async function setJobStatus(
  jobId: string,
  status: "paused" | "published" | "closed",
): Promise<ActionResult<null>> {
  if (
    !z.uuid().safeParse(jobId).success ||
    !["paused", "published", "closed"].includes(status)
  )
    return fail("invalid_input", "Invalid job");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("set_job_status", {
    p_job: jobId,
    p_status: status,
  });
  if (error) return mapDbError(error);
  return done(null);
}

export async function deleteJob(jobId: string): Promise<ActionResult<null>> {
  if (!z.uuid().safeParse(jobId).success)
    return fail("invalid_input", "Invalid job");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error, data } = await ctx.supabase
    .from("jobs")
    .delete()
    .eq("id", jobId)
    .select("id");
  if (error) return mapDbError(error);
  if (!data?.length)
    return fail("forbidden", "Only drafts without applicants can be deleted");
  return done(null);
}

export async function reviewJob(input: unknown): Promise<ActionResult<null>> {
  const parsed = z
    .object({
      jobId: z.uuid(),
      approve: z.boolean(),
      notes: z.string().trim().max(1000).optional(),
    })
    .safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid review");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("review_job", {
    p_job: parsed.data.jobId,
    p_approve: parsed.data.approve,
    p_notes: parsed.data.notes ?? "",
  });
  if (error) return mapDbError(error);
  return done(null);
}

export async function resolveReport(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = z
    .object({
      reportId: z.uuid(),
      dismiss: z.boolean(),
      resolution: z.string().trim().min(2).max(2000),
      takedown: z.boolean(),
    })
    .safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid resolution");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("resolve_report", {
    p_report: parsed.data.reportId,
    p_dismiss: parsed.data.dismiss,
    p_resolution: parsed.data.resolution,
    p_takedown: parsed.data.takedown,
  });
  if (error) return mapDbError(error);
  if (parsed.data.takedown) sweepUnusedFilesAfter();
  return done(null);
}
