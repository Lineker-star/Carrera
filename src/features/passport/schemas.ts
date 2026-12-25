import { z } from "zod";

export const HANDLE_RE = /^[a-z0-9][a-z0-9_-]{2,29}$/;
export const handleSchema = z.object({
  handle: z.string().trim().toLowerCase().regex(HANDLE_RE, "handle_invalid"),
});

export const VISIBILITY_SECTIONS = [
  "bio",
  "skills",
  "experience",
  "education",
  "portfolio",
  "credentials",
] as const;
export type VisibilitySection = (typeof VISIBILITY_SECTIONS)[number];

export const visibilitySchema = z.object({
  profile: z.enum(["public", "private"]),
  sections: z.record(
    z.enum(VISIBILITY_SECTIONS),
    z.enum(["public", "private"]),
  ),
  open_to_work: z.boolean(),
  browse_private: z.boolean().optional(),
});
export type VisibilityInput = z.infer<typeof visibilitySchema>;

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "invalid_date");
const optDate = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "invalid_date");

export const experienceSchema = z
  .object({
    title: text(2, 120),
    company: text(2, 120),
    location: optional(120),
    start_date: dateStr,
    end_date: optDate,
    description: optional(2000),
  })
  .refine((v) => v.end_date === null || v.end_date >= v.start_date, {
    message: "invalid_date",
    path: ["end_date"],
  });
export type ExperienceInput = z.input<typeof experienceSchema>;

const year = z.coerce.number().int().min(1950).max(2100);
export const educationSchema = z
  .object({
    institution: text(2, 160),
    degree: text(2, 160),
    field: optional(160),
    start_year: year,
    end_year: z
      .union([z.literal(""), z.null(), year])
      .transform((v) => (v === "" || v === null ? null : v)),
    description: optional(1000),
  })
  .refine((v) => v.end_year === null || v.end_year >= v.start_year, {
    message: "invalid_date",
    path: ["end_year"],
  });
export type EducationInput = z.input<typeof educationSchema>;

export const portfolioSchema = z.object({
  title: text(2, 120),
  description: optional(2000),
  url: z
    .string()
    .trim()
    .max(300)
    .transform((v) => (v === "" ? null : v))
    .refine(
      (v) => v === null || /^https?:\/\/[^\s]+$/i.test(v),
      "invalid_website",
    ),
  media_paths: z.array(z.string().max(300)).max(6),
  visibility: z.enum(["public", "private"]),
});
export type PortfolioInput = z.input<typeof portfolioSchema>;

export const idSchema = z.object({ id: z.uuid() });
export const skillLevelSchema = z.object({
  skillId: z.uuid(),
  level: z.number().int().min(1).max(5),
});
export const endorseSchema = z.object({
  userId: z.uuid(),
  skillId: z.uuid(),
  comment: z.string().trim().max(300).optional(),
});
export const attestationSchema = z.object({
  orgId: z.uuid(),
  handle: z.string().trim().toLowerCase().regex(HANDLE_RE, "handle_invalid"),
  titleEn: text(3, 140),
  titleFr: text(3, 140),
  skillIds: z.array(z.uuid()).max(10).default([]),
});
export const credentialVisibilitySchema = z.object({
  code: z.string().min(8).max(24),
  isPublic: z.boolean(),
});
export const revokeSchema = z.object({
  code: z.string().min(8).max(24),
  reason: text(3, 300),
});

export const RECOMMENDATION_RELATIONSHIPS = [
  "colleague",
  "manager",
  "mentor",
  "classmate",
  "client",
  "other",
] as const;
export const recommendSchema = z.object({
  userId: z.uuid(),
  relationship: z.enum(RECOMMENDATION_RELATIONSHIPS),
  body: z.string().trim().min(30).max(1200),
});
export const respondRecommendationSchema = z.object({
  id: z.uuid(),
  visible: z.boolean(),
});
