"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CATEGORIES } from "@/features/settings/notification-categories";
import { fail, ok, type ActionResult } from "@/lib/result";
import { authedContext, mapDbError } from "../auth/action-context";

const prefsSchema = z.object({
  prefs: z
    .array(
      z.object({
        category: z.enum(CATEGORIES),
        in_app: z.boolean(),
        email: z.boolean(),
        push: z.boolean(),
        sms: z.boolean().optional(),
        whatsapp: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(CATEGORIES.length),
});

export async function saveNotificationPreferences(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = prefsSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid preferences");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("save_notification_preferences", {
    p_prefs: parsed.data.prefs,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}

/** Only real browser push services; blocks server-side requests to arbitrary hosts. */
const PUSH_HOSTS =
  /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/;
function isPushServiceUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.port &&
      PUSH_HOSTS.test(u.hostname)
    );
  } catch {
    return false;
  }
}

const subSchema = z.object({
  endpoint: z
    .url()
    .max(1000)
    .refine(isPushServiceUrl, "Unsupported push service"),
  p256dh: z.string().min(10).max(200),
  auth: z.string().min(5).max(100),
  userAgent: z.string().max(300).optional(),
});

export async function savePushSubscription(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = subSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid subscription");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.from("push_subscriptions").upsert(
    {
      user_id: ctx.user.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.p256dh,
      auth: parsed.data.auth,
      user_agent: parsed.data.userAgent ?? null,
    },
    { onConflict: "endpoint" },
  );
  if (error) return mapDbError(error);
  return ok(null);
}

export async function removePushSubscription(
  endpoint: string,
): Promise<ActionResult<null>> {
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", endpoint)
    .eq("user_id", ctx.user.id);
  if (error) return mapDbError(error);
  return ok(null);
}
