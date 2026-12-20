"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { LEGAL_VERSION } from "@/lib/legal";
import { LITE_COOKIE } from "@/lib/lite";
import { fail, ok, type ActionResult } from "@/lib/result";
import { authedContext, mapDbError } from "../auth/action-context";

/** Lite mode: lighter pages for slow or expensive connections. A plain cookie, no account needed. */
export async function setLiteMode(input: unknown): Promise<ActionResult<null>> {
  const parsed = z.boolean().safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid value");
  const jar = await cookies();
  if (parsed.data)
    jar.set(LITE_COOKIE, "1", {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
  else jar.delete(LITE_COOKIE);
  revalidatePath("/", "layout");
  return ok(null);
}

/** Stops (or resumes) anonymous product analytics for the signed-in user; pending events are dropped. */
export async function setAnalyticsOptOut(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = z.boolean().safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid value");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("set_analytics_opt_out", {
    p_out: parsed.data,
  });
  if (error) return mapDbError(error);
  return ok(null);
}

/** Marketing emails are opt-in; every change is appended to the consent log. */
export async function setMarketingConsent(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = z.boolean().safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid value");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.from("consents").insert({
    user_id: ctx.user.id,
    kind: "marketing",
    version: LEGAL_VERSION,
    granted: parsed.data,
  });
  if (error) return mapDbError(error);
  return ok(null);
}
