import { z } from "zod";

export const CHANNELS = ["mtn_momo", "orange_money", "card"] as const;
export type Channel = (typeof CHANNELS)[number];

export const checkoutSchema = z
  .object({
    productId: z.uuid(),
    channel: z.enum(CHANNELS),
    phone: z.string().trim().max(24).optional(),
    orgId: z.uuid().optional(),
    jobId: z.uuid().optional(),
    idempotencyKey: z.string().min(8).max(80),
  })
  .refine((v) => v.channel === "card" || Boolean(v.phone), {
    path: ["phone"],
    message: "phone_required",
  });

export const payoutSchema = z.object({
  amount: z.number().int().min(5000).max(10_000_000),
  method: z.enum(["mtn_momo", "orange_money"]),
  phone: z.string().trim().min(8).max(24),
});

export const payoutDecisionSchema = z.object({
  payoutId: z.uuid(),
  action: z.enum(["approve", "reject", "paid"]),
  note: z.string().trim().max(500).optional(),
  reference: z.string().trim().max(120).optional(),
});

export const MIN_PAYOUT_MINOR = 5000;
