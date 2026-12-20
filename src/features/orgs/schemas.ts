import { z } from "zod";

export const orgTypeSchema = z.enum(["company", "institution"]);

export const createOrgSchema = z.object({
  name: z.string().trim().min(2).max(120),
  type: orgTypeSchema,
  city: z.string().trim().max(80).optional(),
});

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

export const orgSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: optionalText(4000),
  website: z
    .string()
    .trim()
    .max(200)
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || /^https?:\/\/[^\s]+$/i.test(v), {
      message: "invalid_website",
    }),
  email: z
    .string()
    .trim()
    .max(200)
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || z.email().safeParse(v).success, {
      message: "invalid_email",
    }),
  phone: optionalText(30),
  city: optionalText(80),
  address: optionalText(240),
  industry: optionalText(80),
  size_range: z
    .enum(["", "1-10", "11-50", "51-200", "201-500", "501+"])
    .transform((v) => (v === "" ? null : v)),
  registration_number: optionalText(60),
});
export type OrgSettingsInput = z.input<typeof orgSettingsSchema>;

export const memberRoleSchema = z.enum([
  "admin",
  "recruiter",
  "instructor",
  "member",
  "owner",
]);

export const inviteSchema = z
  .object({
    orgId: z.uuid(),
    email: z.string().trim().max(200).optional(),
    phone: z.string().trim().max(30).optional(),
    role: z.enum(["admin", "recruiter", "instructor", "member"]),
  })
  .refine((v) => Boolean(v.email) !== Boolean(v.phone), {
    message: "email_or_phone",
    path: ["email"],
  });

export const reviewSchema = z.object({
  requestId: z.uuid(),
  approve: z.boolean(),
  notes: z.string().trim().max(2000).optional(),
});
