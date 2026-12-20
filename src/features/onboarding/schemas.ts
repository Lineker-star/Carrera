import { z } from "zod";
import { CAMEROON_REGIONS } from "@/lib/cameroon";
import { GOALS, ONBOARDING_PERSONAS } from "./constants";

export const languageSchema = z.object({
  locale: z.enum(["fr", "en"]),
  // terms and privacy policy must be accepted to create the account
  acceptTerms: z.literal(true),
});
export const personasSchema = z.object({
  personas: z
    .array(z.enum(ONBOARDING_PERSONAS))
    .min(1)
    .max(ONBOARDING_PERSONAS.length),
});
export const locationSchema = z.object({
  region: z.string().trim().min(1).max(80),
  city: z.string().trim().min(1).max(80),
});
export const skillIdSchema = z.object({ skillId: z.uuid() });
export const skillQuerySchema = z.object({
  query: z.string().trim().min(2).max(60),
});
export const goalsSchema = z.object({
  goals: z.array(z.enum(GOALS)).min(1).max(GOALS.length),
});
export const stepSchema = z.object({ step: z.number().int().min(1).max(6) });

export const knownRegions = CAMEROON_REGIONS.map((r) => r.region) as string[];
