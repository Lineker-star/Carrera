"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/result";
import { validStaffToken } from "../auth/staff-token";
import { createClient } from "../supabase/server";

const schema = z.object({
  token: z.string().min(16).max(128),
  email: z.email().max(254),
  password: z.string().min(1).max(200),
  captchaToken: z.string().min(1).max(4096).optional(),
});

const STAFF_ROLES = ["admin", "moderator", "support", "finance"];
const attempts = new Map<string, number[]>();

/** Best-effort throttle per IP+email (5 tries per 15 minutes); Supabase adds its own limits. */
function allowed(key: string): boolean {
  const now = Date.now();
  const hits = (attempts.get(key) ?? []).filter((t) => now - t < 15 * 60_000);
  if (hits.length >= 5) return false;
  hits.push(now);
  attempts.set(key, hits);
  if (attempts.size > 5000) attempts.clear();
  return true;
}

/** Password sign-in for platform staff, reachable only through the secret link. Every failure looks the same. */
export async function staffSignIn(
  input: unknown,
): Promise<ActionResult<{ next: string }>> {
  const parsed = schema.safeParse(input);
  const generic = fail("invalid_credentials", "Invalid credentials");
  if (!parsed.success) return generic;
  if (!validStaffToken(parsed.data.token)) return generic;
  const ip =
    (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  const email = parsed.data.email.toLowerCase();
  if (!allowed(`${ip}|${email}`))
    return fail("rate_limited", "Too many attempts");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: parsed.data.password,
    options: { captchaToken: parsed.data.captchaToken },
  });
  if (error?.code === "captcha_failed")
    return fail("captcha_failed", "Captcha check failed");
  if (error || !data.user) return generic;

  const { data: roles } = await supabase
    .from("platform_roles")
    .select("role")
    .eq("user_id", data.user.id);
  if (!(roles ?? []).some((r) => STAFF_ROLES.includes(r.role))) {
    await supabase.auth.signOut();
    return generic;
  }
  return ok({ next: "/admin" });
}
