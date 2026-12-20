import { z } from "zod";
import { normalizePhone } from "@/lib/phone";

export const phoneSchema = z
  .string()
  .trim()
  .min(1, "required")
  .transform((v, ctx) => {
    const e164 = normalizePhone(v);
    if (!e164) {
      ctx.addIssue({ code: "custom", message: "invalid_phone" });
      return z.NEVER;
    }
    return e164;
  });

export const emailSchema = z
  .email({ message: "invalid_email" })
  .trim()
  .toLowerCase();

export const otpSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, { message: "invalid_code" });

export const captchaSchema = z.string().min(1).optional();

export const requestPhoneOtpSchema = z.object({
  phone: phoneSchema,
  captchaToken: captchaSchema,
});

export const verifyPhoneOtpSchema = z.object({
  code: otpSchema,
  next: z.string().optional(),
});

export const requestEmailLinkSchema = z.object({
  email: emailSchema,
  captchaToken: captchaSchema,
  next: z.string().optional(),
});

export const profileSchema = z.object({
  full_name: z.string().trim().max(120),
  headline: z.string().trim().max(160),
  bio: z.string().trim().max(2000),
  region: z.string().trim().max(80),
  city: z.string().trim().max(80),
  locale: z.enum(["fr", "en"]),
});
export type ProfileInput = z.infer<typeof profileSchema>;
