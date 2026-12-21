import { z } from "zod";

export const externalCertSchema = z.object({
  provider: z.literal("acadexxa"),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{6,40}$/, "invalid_code"),
  title: z.string().trim().min(2).max(160),
  issued_on: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((d) => !Number.isNaN(Date.parse(d)) && Date.parse(d) <= Date.now())
    .optional()
    .or(z.literal("").transform(() => undefined)),
});
