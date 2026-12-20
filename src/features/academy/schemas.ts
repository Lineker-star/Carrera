import { z } from "zod";

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,79}$/;
const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export const courseSchema = z.object({
  title: text(3, 140),
  subtitle: optional(200),
  description: z.string().trim().max(8000),
  language: z.enum(["fr", "en"]),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  category_id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
  price_minor: z.coerce.number().int().min(0).max(100_000_000),
  est_minutes: z.coerce.number().int().min(0).max(100_000),
  est_data_mb: z.coerce.number().int().min(0).max(100_000),
  certificate_enabled: z.boolean(),
});
export type CourseInput = z.input<typeof courseSchema>;
export const createCourseSchema = z.object({
  title: text(3, 140),
  language: z.enum(["fr", "en"]),
  orgId: z.uuid().nullable().optional(),
});

export const LESSON_TYPES = [
  "video",
  "audio",
  "text",
  "pdf",
  "quiz",
  "assignment",
] as const;
export const lessonSchema = z.object({
  type: z.enum(LESSON_TYPES),
  title: text(1, 140),
  body: z.string().max(20000).optional(),
  media_url: z
    .string()
    .trim()
    .max(500)
    .transform((v) => (v === "" ? null : v))
    .refine(
      (v) => v === null || /^https:\/\/[^\s]+$/i.test(v),
      "invalid_website",
    ),
  audio_url: z
    .string()
    .trim()
    .max(500)
    .transform((v) => (v === "" ? null : v))
    .refine(
      (v) => v === null || /^https:\/\/[^\s]+$/i.test(v),
      "invalid_website",
    ),
  duration_min: z.coerce.number().int().min(0).max(1000),
  size_mb: z.coerce.number().min(0).max(5000),
  is_preview: z.boolean(),
});
export type LessonInput = z.input<typeof lessonSchema>;

export const idSchema = z.object({ id: z.uuid() });
export const reorderSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(200),
});

export const questionSchema = z
  .object({
    kind: z.enum(["single", "multi", "true_false", "short"]),
    prompt: text(1, 1000),
    options: z
      .array(z.object({ id: z.string().min(1).max(8), text: text(1, 300) }))
      .max(8),
    explanation: optional(1000),
    points: z.coerce.number().int().min(1).max(100),
    answer: z.union([z.string(), z.array(z.string()), z.boolean()]),
  })
  .superRefine((q, ctx) => {
    const ids = q.options.map((o) => o.id);
    const bad = (m: string) =>
      ctx.addIssue({ code: "custom", message: m, path: ["answer"] });
    if (q.kind === "single") {
      if (
        q.options.length < 2 ||
        typeof q.answer !== "string" ||
        !ids.includes(q.answer)
      )
        bad("invalid_question");
    } else if (q.kind === "multi") {
      if (
        q.options.length < 2 ||
        !Array.isArray(q.answer) ||
        q.answer.length === 0 ||
        !q.answer.every((a) => ids.includes(a))
      )
        bad("invalid_question");
    } else if (q.kind === "true_false") {
      if (typeof q.answer !== "boolean") bad("invalid_question");
    } else if (
      !Array.isArray(q.answer) ||
      q.answer.length === 0 ||
      q.answer.some((a) => a.trim() === "")
    ) {
      bad("invalid_question");
    }
  });
export type QuestionInput = z.input<typeof questionSchema>;

export const quizSettingsSchema = z.object({
  lessonId: z.uuid(),
  pass_mark: z.coerce.number().int().min(1).max(100),
  max_attempts: z.coerce.number().int().min(1).max(20),
});
export const assignmentSettingsSchema = z.object({
  lessonId: z.uuid(),
  instructions: z.string().trim().max(4000),
  max_points: z.coerce.number().int().min(1).max(1000),
  pass_percent: z.coerce.number().int().min(1).max(100),
});

export const quizSubmitSchema = z.object({
  quizId: z.uuid(),
  answers: z.record(
    z.uuid(),
    z.union([
      z.string().max(300),
      z.array(z.string().max(8)).max(8),
      z.boolean(),
    ]),
  ),
});
export const assignmentSubmitSchema = z.object({
  assignmentId: z.uuid(),
  body: z.string().max(8000).optional(),
  filePath: z.string().max(300).nullable().optional(),
});
export const gradeSchema = z.object({
  submissionId: z.uuid(),
  grade: z.coerce.number().int().min(0).max(1000),
  feedback: z.string().trim().max(4000).optional(),
});
export const reviewCourseSchema = z.object({
  courseId: z.uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
});
export const adminCourseReviewSchema = z.object({
  courseId: z.uuid(),
  approve: z.boolean(),
  notes: z.string().trim().max(1000).optional(),
});
export const cohortSchema = z.object({
  orgId: z.uuid(),
  courseId: z.uuid(),
  name: text(2, 120),
  starts_on: z.string().optional(),
  ends_on: z.string().optional(),
  seat_limit: z.coerce.number().int().min(1).max(5000).optional(),
});

/** Parses a pasted CSV/list of emails or phone numbers (one per row, first column). */
export function parseContacts(raw: string): {
  emails: string[];
  phones: string[];
  invalid: string[];
} {
  const emails = new Set<string>();
  const phones = new Set<string>();
  const invalid: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const cell =
      line
        .split(/[;,\t]/)[0]
        ?.trim()
        .replace(/^"|"$/g, "") ?? "";
    if (!cell || /^(e-?mail|phone|t[ée]l[ée]phone)$/i.test(cell)) continue;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cell)) emails.add(cell.toLowerCase());
    else if (/^\+?[0-9 ().-]{8,20}$/.test(cell)) phones.add(cell);
    else invalid.push(cell);
  }
  return { emails: [...emails], phones: [...phones], invalid };
}
