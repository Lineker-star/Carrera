import { z } from "zod";

export const SUPPORT_TOPICS = [
  "account",
  "jobs",
  "courses",
  "payments",
  "employer",
  "safety",
  "privacy",
  "other",
] as const;
export type SupportTopic = (typeof SUPPORT_TOPICS)[number];

export const supportRequestSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(254),
  topic: z.enum(SUPPORT_TOPICS),
  message: z.string().trim().min(10).max(3000),
  locale: z.enum(["fr", "en"]),
  /** Hidden field: people leave it empty, form-filling bots do not. */
  website: z.string().max(200).optional(),
});

export const supportReplySchema = z.object({
  id: z.uuid(),
  /** Empty closes the request without an answer. */
  reply: z.string().trim().max(5000),
});
