"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  alertSchema,
  applySchema,
  interviewSchema,
  reportSchema,
  APPLICATION_STATUSES,
} from "@/features/jobs/schemas";
import {
  MAX_CV_BYTES,
  MIME_BY_KIND,
  detectDocumentKind,
  sanitizeFilename,
} from "@/lib/files";
import { fail, ok, type ActionResult } from "@/lib/result";
import { authedContext, mapDbError } from "../auth/action-context";

const done = <T>(data: T): ActionResult<T> => {
  revalidatePath("/", "layout");
  return ok(data);
};
const uuid = z.uuid();

// ----------------------------------------------------------------- seeker
export async function uploadApplicationCv(
  formData: FormData,
): Promise<ActionResult<{ id: string; name: string }>> {
  const file = formData.get("cv");
  if (!(file instanceof File) || file.size === 0)
    return fail("invalid_input", "No file");
  if (file.size > MAX_CV_BYTES) return fail("file_too_large", "File too large");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = detectDocumentKind(bytes);
  if (!kind) return fail("file_type", "Unsupported file type");
  const safe = sanitizeFilename(file.name);
  const path = `${ctx.user.id}/cv-${crypto.randomUUID()}-${safe}`;
  const up = await ctx.supabase.storage
    .from("documents")
    .upload(path, bytes, { contentType: MIME_BY_KIND[kind], upsert: false });
  if (up.error) return fail("upload_failed", up.error.message);
  const { data, error } = await ctx.supabase
    .from("documents")
    .insert({
      user_id: ctx.user.id,
      kind: "cv",
      storage_path: path,
      original_name: safe,
      mime_type: MIME_BY_KIND[kind],
      size_bytes: bytes.byteLength,
    })
    .select("id")
    .single();
  if (error) {
    await ctx.supabase.storage.from("documents").remove([path]);
    return mapDbError(error);
  }
  return done({ id: data.id, name: safe });
}

export async function applyToJob(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = applySchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid application");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("apply_to_job", {
    p_job: parsed.data.jobId,
    p_cover: parsed.data.cover ?? "",
    // generated RPC types cannot express a NULL uuid argument; Postgres accepts it
    p_document: (parsed.data.documentId ?? null) as unknown as string,
    p_answers: parsed.data.answers,
  });
  if (error) return mapDbError(error);
  return done({ id: data });
}

export async function withdrawApplication(
  id: string,
): Promise<ActionResult<null>> {
  if (!uuid.safeParse(id).success)
    return fail("invalid_input", "Invalid application");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("withdraw_application", {
    p_app: id,
  });
  if (error) return mapDbError(error);
  return done(null);
}

export async function toggleSavedJob(
  jobId: string,
  save: boolean,
): Promise<ActionResult<null>> {
  if (!uuid.safeParse(jobId).success)
    return fail("invalid_input", "Invalid job");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const res = save
    ? await ctx.supabase
        .from("saved_jobs")
        .upsert(
          { user_id: ctx.user.id, job_id: jobId },
          { onConflict: "user_id,job_id", ignoreDuplicates: true },
        )
    : await ctx.supabase
        .from("saved_jobs")
        .delete()
        .eq("job_id", jobId)
        .eq("user_id", ctx.user.id);
  if (res.error) return mapDbError(res.error);
  return done(null);
}

export async function createJobAlert(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = alertSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid alert");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.from("job_alerts").insert({
    user_id: ctx.user.id,
    name: parsed.data.name,
    query: parsed.data.query || null,
    filters: parsed.data.filters as never,
    frequency: parsed.data.frequency,
  });
  if (error) return mapDbError(error);
  return done(null);
}

export async function updateJobAlert(
  id: string,
  patch: { active?: boolean; frequency?: "instant" | "daily" | "weekly" },
): Promise<ActionResult<null>> {
  if (!uuid.safeParse(id).success)
    return fail("invalid_input", "Invalid alert");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("job_alerts")
    .update(patch)
    .eq("id", id);
  if (error) return mapDbError(error);
  return done(null);
}

export async function deleteJobAlert(id: string): Promise<ActionResult<null>> {
  if (!uuid.safeParse(id).success)
    return fail("invalid_input", "Invalid alert");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.from("job_alerts").delete().eq("id", id);
  if (error) return mapDbError(error);
  return done(null);
}

export async function reportTarget(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid report");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("report_target", {
    p_type: parsed.data.type,
    p_id: parsed.data.id,
    p_reason: parsed.data.reason,
    p_details: parsed.data.details ?? "",
  });
  if (error) return mapDbError(error);
  return ok(null);
}

export async function markNotificationsRead(
  ids?: string[],
): Promise<ActionResult<null>> {
  if (ids && !z.array(uuid).max(200).safeParse(ids).success)
    return fail("invalid_input", "Invalid ids");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("mark_notifications_read", {
    p_ids: ids,
  });
  if (error) return mapDbError(error);
  return done(null);
}

// -------------------------------------------------------------------- ATS
export async function moveApplication(
  id: string,
  status: string,
  note?: string,
): Promise<ActionResult<null>> {
  const st = z.enum(APPLICATION_STATUSES).safeParse(status);
  if (!uuid.safeParse(id).success || !st.success || st.data === "withdrawn")
    return fail("invalid_input", "Invalid move");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("move_application", {
    p_app: id,
    p_status: st.data,
    p_note: note?.slice(0, 1000) ?? "",
  });
  if (error) return mapDbError(error);
  return done(null);
}

export async function bulkRejectApplications(
  ids: string[],
  message: string,
): Promise<ActionResult<{ count: number }>> {
  if (
    !z.array(uuid).min(1).max(100).safeParse(ids).success ||
    message.length > 1000
  )
    return fail("invalid_input", "Invalid selection");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("bulk_reject", {
    p_apps: ids,
    p_message: message,
  });
  if (error) return mapDbError(error);
  return done({ count: data });
}

export async function rateApplication(
  id: string,
  rating: number,
): Promise<ActionResult<null>> {
  if (
    !uuid.safeParse(id).success ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5
  )
    return fail("invalid_input", "Invalid rating");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("rate_application", {
    p_app: id,
    p_rating: rating,
  });
  if (error) return mapDbError(error);
  return done(null);
}

export async function addApplicationNote(
  id: string,
  body: string,
): Promise<ActionResult<null>> {
  if (!uuid.safeParse(id).success || !body.trim() || body.length > 4000)
    return fail("invalid_input", "Invalid note");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("add_application_note", {
    p_app: id,
    p_body: body,
  });
  if (error) return mapDbError(error);
  return done(null);
}

export async function scheduleInterview(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = interviewSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid interview");
  const at = new Date(parsed.data.at);
  if (Number.isNaN(at.getTime())) return fail("invalid_date", "Invalid date");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("schedule_interview", {
    p_app: parsed.data.applicationId,
    p_at: at.toISOString(),
    p_duration: parsed.data.duration,
    p_mode: parsed.data.mode,
    p_location: parsed.data.location ?? "",
    p_interviewers: parsed.data.interviewers,
  });
  if (error) return mapDbError(error);
  return done({ id: data });
}

export async function cancelInterview(id: string): Promise<ActionResult<null>> {
  if (!uuid.safeParse(id).success)
    return fail("invalid_input", "Invalid interview");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("cancel_interview", {
    p_interview: id,
  });
  if (error) return mapDbError(error);
  return done(null);
}

export async function inviteCandidate(
  jobId: string,
  userId: string,
): Promise<ActionResult<null>> {
  if (!uuid.safeParse(jobId).success || !uuid.safeParse(userId).success)
    return fail("invalid_input", "Invalid invitation");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("invite_candidate", {
    p_job: jobId,
    p_user: userId,
  });
  if (error) return mapDbError(error);
  return done(null);
}

/** Candidate drawer data (read action). Authorisation is enforced inside the RPCs. */
export async function loadCandidate(id: string): Promise<
  ActionResult<{
    candidate: import("../queries/jobs").Candidate;
    cvUrl: string | null;
  }>
> {
  if (!uuid.safeParse(id).success)
    return fail("invalid_input", "Invalid application");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { getCandidate, candidateCvUrl } = await import("../queries/jobs");
  try {
    const candidate = await getCandidate(id);
    if (!candidate) return fail("not_found", "Not found");
    return ok({ candidate, cvUrl: await candidateCvUrl(id) });
  } catch {
    return fail("forbidden", "Not allowed");
  }
}
