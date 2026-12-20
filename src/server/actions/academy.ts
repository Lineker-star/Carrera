"use server";

import { revalidatePath } from "next/cache";
import {
  assignmentSubmitSchema,
  idSchema,
  quizSubmitSchema,
  reviewCourseSchema,
} from "@/features/academy/schemas";
import {
  MIME_BY_KIND,
  detectDocumentKind,
  detectImageKind,
  IMAGE_MIME,
  sanitizeFilename,
} from "@/lib/files";
import { fail, ok, type ActionResult } from "@/lib/result";
import { z } from "zod";
import { authedContext, mapDbError } from "../auth/action-context";
import { finalizeCourseCompletion } from "../academy/finalize";

type Progress = {
  course_id: string;
  user_id: string;
  progress_pct: number;
  completed_now: boolean;
};

async function afterProgress(p: Progress | null | undefined) {
  if (!p)
    return {
      certificate: null as string | null,
      progress: null as number | null,
    };
  let certificate: string | null = null;
  if (p.completed_now)
    certificate = (await finalizeCourseCompletion(p.user_id, p.course_id)).code;
  revalidatePath("/", "layout");
  return { certificate, progress: p.progress_pct };
}

export async function enrollInCourse(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid course");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("enroll_in_course", {
    p_course: parsed.data.id,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}

export async function completeLesson(
  input: unknown,
): Promise<
  ActionResult<{ progress: number | null; certificate: string | null }>
> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid lesson");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("complete_lesson", {
    p_lesson: parsed.data.id,
  });
  if (error) return mapDbError(error);
  return ok(await afterProgress(data as Progress));
}

export async function saveLessonPosition(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = z
    .object({ id: z.uuid(), sec: z.number().int().min(0).max(100000) })
    .safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid position");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("save_lesson_position", {
    p_lesson: parsed.data.id,
    p_sec: parsed.data.sec,
  });
  if (error) return mapDbError(error);
  return ok(null);
}

export type QuizResult = {
  score: number;
  passed: boolean;
  attemptsLeft: number;
  results: {
    question_id: string;
    correct: boolean;
    explanation: string | null;
  }[];
  certificate: string | null;
  progress: number | null;
};

export async function submitQuiz(
  input: unknown,
): Promise<ActionResult<QuizResult>> {
  const parsed = quizSubmitSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid answers");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("submit_quiz_attempt", {
    p_quiz: parsed.data.quizId,
    p_answers: parsed.data.answers,
  });
  if (error) return mapDbError(error);
  const r = data as {
    score: number;
    passed: boolean;
    attempts_left: number;
    results: QuizResult["results"];
    progress: Progress | null;
  };
  const after = await afterProgress(r.progress);
  return ok({
    score: r.score,
    passed: r.passed,
    attemptsLeft: r.attempts_left,
    results: r.results,
    ...after,
  });
}

export async function uploadSubmissionFile(
  formData: FormData,
): Promise<ActionResult<{ path: string }>> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0)
    return fail("invalid_input", "No file");
  if (file.size > 10 * 1024 * 1024)
    return fail("file_too_large", "File too large");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = detectDocumentKind(bytes);
  const img = doc ? null : detectImageKind(bytes);
  if (!doc && !img) return fail("file_type", "Unsupported file type");
  if (img === "webp") return fail("file_type", "Unsupported file type");
  const path = `${ctx.user.id}/${crypto.randomUUID()}-${sanitizeFilename(file.name)}`;
  const { error } = await ctx.supabase.storage
    .from("submissions")
    .upload(path, bytes, {
      contentType: doc ? MIME_BY_KIND[doc] : IMAGE_MIME[img!],
    });
  if (error) return fail("upload_failed", error.message);
  return ok({ path });
}

export async function submitAssignment(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = assignmentSubmitSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid submission");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("submit_assignment", {
    p_assignment: parsed.data.assignmentId,
    p_body: parsed.data.body ?? "",
    p_file_path: parsed.data.filePath ?? undefined,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}

export async function saveCourseReview(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = reviewCourseSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid review");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const row = {
    course_id: parsed.data.courseId,
    user_id: ctx.user.id,
    rating: parsed.data.rating,
    comment: parsed.data.comment || null,
  };
  const { error } = await ctx.supabase
    .from("course_reviews")
    .upsert(row, { onConflict: "course_id,user_id" });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}
