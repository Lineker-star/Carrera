import { z } from "zod";
import { acadexxaSlug, isPartnerUrl } from "@/lib/partners";

export const JOB_TYPES = [
  "full_time",
  "part_time",
  "internship",
  "apprenticeship",
  "contract",
  "freelance",
  "volunteer",
] as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

/** A job posted by an admin that is applied for on the partner platform (One Village). */
export const partnerJobSchema = z.object({
  title: z.string().trim().min(3).max(160),
  employer: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(80),
  jobType: z.enum(JOB_TYPES),
  url: z
    .string()
    .trim()
    .max(300)
    .refine((u) => isPartnerUrl("onevillage", u), "invalid_partner_url"),
  summary: optionalText(600),
  closesOn: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((d) => !Number.isNaN(Date.parse(d)), "invalid_date")
    .optional()
    .or(z.literal("").transform(() => undefined)),
});

/** An ACADEXXA course added by hand (URL or slug). */
export const partnerCourseSchema = z.object({
  course: z
    .string()
    .trim()
    .max(300)
    .transform((v) => acadexxaSlug(v))
    .refine((v): v is string => v !== null, "invalid_partner_url"),
  title: z.string().trim().min(2).max(200),
  level: z
    .enum(["beginner", "intermediate", "advanced", "expert", "master"])
    .optional()
    .or(z.literal("").transform(() => undefined)),
  domain: optionalText(120),
});

export const listingToggleSchema = z.object({
  id: z.uuid(),
  value: z.boolean(),
});
export const idOnlySchema = z.object({ id: z.uuid() });
