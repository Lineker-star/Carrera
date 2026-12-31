import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { fail, type ActionResult } from "@/lib/result";
import { kickDelivery } from "../notifications/kick";
import { createClient } from "../supabase/server";
import { getCurrentUser } from "./guards";

/** Signed-in user + RLS-bound client for server actions, or a typed failure. */
export async function authedContext() {
  const user = await getCurrentUser();
  if (!user)
    return {
      ok: false as const,
      error: fail("unauthorized", "Sign in required"),
    };
  kickDelivery();
  return { ok: true as const, user, supabase: await createClient() };
}

const KNOWN = [
  "org_limit_reached",
  "last_owner",
  "only_owner_can_change_owner",
  "invite_not_found",
  "invite_used",
  "invite_expired",
  "invite_mismatch",
  "registration_number_required",
  "verification_not_allowed",
  "invalid_document_path",
  "notes_required",
  "request_not_pending",
  "already_graded",
  "attempts_exhausted",
  "cohort_full",
  "course_incomplete",
  "empty_submission",
  "invalid_grade",
  "invalid_state",
  "lesson_requires_submission",
  "module_not_found",
  "not_enrolled",
  "payment_required",
  "payments_not_live",
  "quiz_empty",
  "job_incomplete",
  "job_limit_reached",
  "apply_external",
  "cannot_apply_own_org",
  "invalid_document",
  "application_limit",
  "answer_required",
  "already_applied",
  "invalid_date",
  "verification_required",
  "invite_limit",
  "already_invited",
  "report_limit",
  "already_reported",
  "alert_limit",
  "ai_unavailable",
  "ai_budget_reached",
  "ai_quota_reached",
  "ai_failed",
  "cv_unreadable",
  "handle_reserved",
  "cannot_endorse_self",
  "endorsement_limit",
  "not_connected",
  "recommendation_limit",
  "onboarding_required",
  "not_found",
  "payment_limit",
  "already_enrolled",
  "payout_too_small",
  "insufficient_balance",
  "reference_required",
  "blocked",
  "photo_missing",
  "file_missing",
  "event_ended",
  "capacity_below_going",
  "rate_limited",
] as const;

/** Maps Postgres/PostgREST errors to stable, i18n-able codes. */
export function mapDbError(
  error: Pick<PostgrestError, "code" | "message">,
): ActionResult<never> {
  const known = KNOWN.find((k) => error.message.includes(k));
  if (known) return fail(known, error.message);
  if (error.code === "42501") return fail("forbidden", error.message);
  if (error.code === "23505") return fail("conflict", error.message);
  if (error.code === "23514" || error.code === "22P02")
    return fail("invalid_input", error.message);
  return fail("unknown", error.message);
}
