"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  adminCourseReviewSchema,
  assignmentSettingsSchema,
  courseSchema,
  createCourseSchema,
  gradeSchema,
  idSchema,
  lessonSchema,
  questionSchema,
  quizSettingsSchema,
  reorderSchema,
  slugify,
} from "@/features/academy/schemas";
import { sanitizeFilename } from "@/lib/files";
import { fail, ok, type ActionResult } from "@/lib/result";
import { finalizeCourseCompletion } from "../academy/finalize";
import { authedContext, mapDbError } from "../auth/action-context";

const done = <T>(data: T): ActionResult<T> => {
  revalidatePath("/", "layout");
  return ok(data);
};

export async function createCourse(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createCourseSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid course");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data: profile } = await ctx.supabase
    .from("profiles")
    .select("full_name")
    .eq("id", ctx.user.id)
    .single();
  const base = slugify(parsed.data.title) || "course";
  for (let i = 0; i < 5; i++) {
    const slug = `${base}-${crypto.randomUUID().slice(0, 4)}`;
    const { data, error } = await ctx.supabase
      .from("courses")
      .insert({
        instructor_id: ctx.user.id,
        instructor_name: profile?.full_name ?? null,
        owner_org_id: parsed.data.orgId ?? null,
        slug,
        title: parsed.data.title,
        language: parsed.data.language,
      })
      .select("id")
      .single();
    if (!error) return done({ id: data.id });
    if (error.code !== "23505") return mapDbError(error);
  }
  return fail("conflict", "Could not allocate a slug");
}

export async function updateCourse(
  courseId: string,
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = courseSchema.safeParse(input);
  if (!z.uuid().safeParse(courseId).success || !parsed.success)
    return fail("invalid_input", "Invalid course");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error, data } = await ctx.supabase
    .from("courses")
    .update(parsed.data)
    .eq("id", courseId)
    .select("id");
  if (error) return mapDbError(error);
  if (!data?.length) return fail("forbidden", "Not allowed");
  return done(null);
}

export async function setCourseSkills(
  courseId: string,
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = z
    .array(
      z.object({ skillId: z.uuid(), level: z.number().int().min(1).max(5) }),
    )
    .max(12)
    .safeParse(input);
  if (!z.uuid().safeParse(courseId).success || !parsed.success)
    return fail("invalid_input", "Invalid skills");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const del = await ctx.supabase
    .from("course_skills")
    .delete()
    .eq("course_id", courseId);
  if (del.error) return mapDbError(del.error);
  if (parsed.data.length) {
    const ins = await ctx.supabase.from("course_skills").insert(
      parsed.data.map((s) => ({
        course_id: courseId,
        skill_id: s.skillId,
        level_gained: s.level,
      })),
    );
    if (ins.error) return mapDbError(ins.error);
  }
  return done(null);
}

async function rpcAction(
  fn: "submit_course_for_review" | "archive_course",
  courseId: unknown,
): Promise<ActionResult<null>> {
  const parsed = z.uuid().safeParse(courseId);
  if (!parsed.success) return fail("invalid_input", "Invalid course");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc(fn, { p_course: parsed.data });
  if (error) return mapDbError(error);
  return done(null);
}
export async function submitCourseForReview(
  courseId: unknown,
): Promise<ActionResult<null>> {
  return rpcAction("submit_course_for_review", courseId);
}
export async function archiveCourse(
  courseId: unknown,
): Promise<ActionResult<null>> {
  return rpcAction("archive_course", courseId);
}

export async function deleteCourse(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid course");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error, data } = await ctx.supabase
    .from("courses")
    .delete()
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return mapDbError(error);
  if (!data?.length)
    return fail(
      "forbidden",
      "Only unpublished courses without learners can be deleted",
    );
  return done(null);
}

// ------------------------------------------------------------------ modules
export async function addModule(
  courseId: string,
  title: string,
): Promise<ActionResult<{ id: string }>> {
  const t = z.string().trim().min(1).max(140).safeParse(title);
  if (!z.uuid().safeParse(courseId).success || !t.success)
    return fail("invalid_input", "Invalid module");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { count } = await ctx.supabase
    .from("course_modules")
    .select("id", { count: "exact", head: true })
    .eq("course_id", courseId);
  const { data, error } = await ctx.supabase
    .from("course_modules")
    .insert({ course_id: courseId, title: t.data, position: count ?? 0 })
    .select("id")
    .single();
  if (error) return mapDbError(error);
  return done({ id: data.id });
}

export async function renameModule(
  id: string,
  title: string,
): Promise<ActionResult<null>> {
  const t = z.string().trim().min(1).max(140).safeParse(title);
  if (!z.uuid().safeParse(id).success || !t.success)
    return fail("invalid_input", "Invalid module");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("course_modules")
    .update({ title: t.data })
    .eq("id", id);
  if (error) return mapDbError(error);
  return done(null);
}

export async function deleteModule(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid module");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("course_modules")
    .delete()
    .eq("id", parsed.data.id);
  if (error) return mapDbError(error);
  return done(null);
}

export async function reorderModules(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = reorderSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid order");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  for (const [i, id] of parsed.data.ids.entries()) {
    const { error } = await ctx.supabase
      .from("course_modules")
      .update({ position: i })
      .eq("id", id);
    if (error) return mapDbError(error);
  }
  return done(null);
}

// ------------------------------------------------------------------ lessons
function lessonRow(v: z.output<typeof lessonSchema>) {
  return {
    type: v.type,
    title: v.title,
    content: { body: v.body ?? "", audio_url: v.audio_url },
    media_url: v.media_url,
    duration_sec: v.duration_min * 60,
    size_mb: v.size_mb,
    is_preview: v.is_preview,
  };
}

export async function addLesson(
  moduleId: string,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = lessonSchema.safeParse(input);
  if (!z.uuid().safeParse(moduleId).success || !parsed.success)
    return fail("invalid_input", "Invalid lesson");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { count } = await ctx.supabase
    .from("lessons")
    .select("id", { count: "exact", head: true })
    .eq("module_id", moduleId);
  const { data, error } = await ctx.supabase
    .from("lessons")
    // course_id is filled by the lessons_course_guard trigger (not client-writable)
    .insert({
      module_id: moduleId,
      position: count ?? 0,
      ...lessonRow(parsed.data),
    } as never)
    .select("id")
    .single();
  if (error) return mapDbError(error);
  if (parsed.data.type === "quiz") {
    const q = await ctx.supabase.from("quizzes").insert({ lesson_id: data.id });
    if (q.error) return mapDbError(q.error);
  } else if (parsed.data.type === "assignment") {
    const a = await ctx.supabase
      .from("assignments")
      .insert({ lesson_id: data.id });
    if (a.error) return mapDbError(a.error);
  }
  return done({ id: data.id });
}

export async function updateLesson(
  id: string,
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = lessonSchema.safeParse(input);
  if (!z.uuid().safeParse(id).success || !parsed.success)
    return fail("invalid_input", "Invalid lesson");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { type: _type, ...row } = lessonRow(parsed.data);
  void _type; // the type of an existing lesson cannot change (quiz/assignment rows hang off it)
  const { error, data } = await ctx.supabase
    .from("lessons")
    .update(row)
    .eq("id", id)
    .select("id");
  if (error) return mapDbError(error);
  if (!data?.length) return fail("forbidden", "Not allowed");
  return done(null);
}

export async function deleteLesson(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid lesson");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("lessons")
    .delete()
    .eq("id", parsed.data.id);
  if (error) return mapDbError(error);
  return done(null);
}

export async function reorderLessons(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = reorderSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid order");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  for (const [i, id] of parsed.data.ids.entries()) {
    const { error } = await ctx.supabase
      .from("lessons")
      .update({ position: i })
      .eq("id", id);
    if (error) return mapDbError(error);
  }
  return done(null);
}

function sniffMedia(b: Uint8Array): { mime: string; ext: string } | null {
  const at = (sig: number[], off = 0) => sig.every((x, i) => b[off + i] === x);
  if (at([0x66, 0x74, 0x79, 0x70], 4)) return { mime: "video/mp4", ext: "mp4" }; // ftyp
  if (at([0x1a, 0x45, 0xdf, 0xa3])) return { mime: "video/webm", ext: "webm" };
  if (at([0x49, 0x44, 0x33]) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0))
    return { mime: "audio/mpeg", ext: "mp3" };
  if (at([0x25, 0x50, 0x44, 0x46, 0x2d]))
    return { mime: "application/pdf", ext: "pdf" };
  return null;
}

/** Attach an uploaded file (≤50 MB, Supabase Storage) to a lesson. Larger media: use an https link. */
export async function uploadLessonMedia(
  formData: FormData,
): Promise<ActionResult<{ path: string; sizeMb: number }>> {
  const file = formData.get("file");
  const lessonId = formData.get("lessonId");
  if (
    !(file instanceof File) ||
    file.size === 0 ||
    typeof lessonId !== "string" ||
    !z.uuid().safeParse(lessonId).success
  )
    return fail("invalid_input", "Invalid upload");
  if (file.size > 50 * 1024 * 1024)
    return fail("file_too_large", "File too large");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data: lesson } = await ctx.supabase
    .from("lessons")
    .select("course_id, media_path")
    .eq("id", lessonId)
    .maybeSingle();
  if (!lesson) return fail("forbidden", "Not allowed");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffMedia(bytes);
  if (!kind) return fail("file_type", "Unsupported file type");
  const path = `${lesson.course_id}/${crypto.randomUUID()}-${sanitizeFilename(file.name)}`;
  const up = await ctx.supabase.storage
    .from("course-media")
    .upload(path, bytes, { contentType: kind.mime });
  if (up.error) return fail("upload_failed", up.error.message);
  const sizeMb = Math.round((file.size / 1024 / 1024) * 10) / 10;
  const { error } = await ctx.supabase
    .from("lessons")
    .update({ media_path: path, size_mb: sizeMb })
    .eq("id", lessonId);
  if (error) {
    await ctx.supabase.storage.from("course-media").remove([path]);
    return mapDbError(error);
  }
  if (lesson.media_path)
    await ctx.supabase.storage.from("course-media").remove([lesson.media_path]);
  return done({ path, sizeMb });
}

// -------------------------------------------------------------- quiz/assignment
export async function saveQuizSettings(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = quizSettingsSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid settings");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("quizzes")
    .update({
      pass_mark: parsed.data.pass_mark,
      max_attempts: parsed.data.max_attempts,
    })
    .eq("lesson_id", parsed.data.lessonId);
  if (error) return mapDbError(error);
  return done(null);
}

export async function saveQuestion(
  quizId: string,
  questionId: string | null,
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = questionSchema.safeParse(input);
  if (!z.uuid().safeParse(quizId).success || !parsed.success)
    return fail("invalid_input", "Invalid question");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const q = parsed.data;
  const row = {
    kind: q.kind,
    prompt: q.prompt,
    options: q.kind === "single" || q.kind === "multi" ? q.options : [],
    explanation: q.explanation,
    points: q.points,
  };
  let id = questionId;
  if (id) {
    const { error } = await ctx.supabase
      .from("quiz_questions")
      .update(row)
      .eq("id", id);
    if (error) return mapDbError(error);
  } else {
    const { count } = await ctx.supabase
      .from("quiz_questions")
      .select("id", { count: "exact", head: true })
      .eq("quiz_id", quizId);
    const { data, error } = await ctx.supabase
      .from("quiz_questions")
      .insert({ ...row, quiz_id: quizId, position: count ?? 0 })
      .select("id")
      .single();
    if (error) return mapDbError(error);
    id = data.id;
  }
  const key = await ctx.supabase
    .from("quiz_answer_keys")
    .upsert(
      { question_id: id, answer: q.answer },
      { onConflict: "question_id" },
    );
  if (key.error) return mapDbError(key.error);
  return done(null);
}

export async function deleteQuestion(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid question");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("quiz_questions")
    .delete()
    .eq("id", parsed.data.id);
  if (error) return mapDbError(error);
  return done(null);
}

export async function saveAssignmentSettings(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = assignmentSettingsSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid settings");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { lessonId, ...row } = parsed.data;
  const { error } = await ctx.supabase
    .from("assignments")
    .update(row)
    .eq("lesson_id", lessonId);
  if (error) return mapDbError(error);
  return done(null);
}

export async function gradeSubmission(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = gradeSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid grade");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("grade_submission", {
    p_submission: parsed.data.submissionId,
    p_grade: parsed.data.grade,
    p_feedback: parsed.data.feedback ?? "",
  });
  if (error) return mapDbError(error);
  const p = data as {
    completed_now?: boolean;
    user_id: string;
    course_id: string;
  };
  if (p.completed_now) await finalizeCourseCompletion(p.user_id, p.course_id);
  return done(null);
}

export async function reviewCourse(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = adminCourseReviewSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid review");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("review_course", {
    p_course: parsed.data.courseId,
    p_approve: parsed.data.approve,
    p_notes: parsed.data.notes ?? "",
  });
  if (error) return mapDbError(error);
  return done(null);
}
