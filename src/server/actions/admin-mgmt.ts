"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/result";
import { authedContext, mapDbError } from "../auth/action-context";

const text = (max: number) => z.string().trim().max(max);

const announceSchema = z.object({
  titleEn: text(120).min(3),
  titleFr: text(120).min(3),
  bodyEn: text(500),
  bodyFr: text(500),
  link: z
    .string()
    .trim()
    .max(200)
    .regex(/^\/[^/]/, "link")
    .optional()
    .or(z.literal("")),
  audience: z.enum([
    "all",
    "learners",
    "job_seekers",
    "employers",
    "entrepreneurs",
  ]),
  city: text(80).optional(),
});

/** Sends an in-app announcement to a whole audience. Admin only (enforced in SQL), audited, limited per day. */
export async function sendAnnouncement(
  input: unknown,
): Promise<ActionResult<{ recipients: number }>> {
  const parsed = announceSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid announcement");
  const d = parsed.data;
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await (
    ctx.supabase as unknown as {
      rpc: (
        fn: string,
        args: Record<string, unknown>,
      ) => PromiseLike<{
        data: unknown;
        error: Parameters<typeof mapDbError>[0] | null;
      }>;
    }
  ).rpc("admin_announce", {
    p_title: { en: d.titleEn, fr: d.titleFr },
    p_body: { en: d.bodyEn, fr: d.bodyFr },
    p_link: d.link || null,
    p_audience: d.audience,
    p_city: d.city || null,
  });
  if (error) return mapDbError(error);
  revalidatePath("/admin/announcements");
  return ok({ recipients: Number(data ?? 0) });
}
