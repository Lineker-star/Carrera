"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { emailSchema, otpSchema } from "@/features/auth/schemas";
import { fail, ok, type ActionResult } from "@/lib/result";
import { safeNext } from "@/lib/safe-next";
import {
  consumeStaffCode,
  issueStaffCode,
  mintSessionTokenHash,
  recentCodeCount,
} from "../admin/staff-codes";
import { emailConfigured, sendEmail } from "../email/send";
import { LoginCodeEmail } from "../email/login-code";
import { createClient } from "../supabase/server";
import { requestEmailLink } from "./auth";

const hits = new Map<string, number[]>();
/** Best-effort per-instance throttle; the database count below is the durable per-address limit. */
function allowed(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) return false;
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return true;
}

async function clientIp(): Promise<string> {
  return (
    (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"
  );
}

/**
 * Step 1: email a 6-digit code (this is both "create account" and "sign in"). If the code email cannot
 * be sent (provider down or domain not yet verified) we fall back to Supabase's sign-in link email so
 * people are never locked out. The reply is identical for known and unknown addresses.
 */
export async function requestLoginCode(
  input: unknown,
): Promise<ActionResult<{ email: string; via: "code" | "link" }>> {
  const parsed = z
    .object({ email: emailSchema, next: z.string().max(300).optional() })
    .safeParse(input);
  if (!parsed.success) return fail("invalid_email", "Invalid email");
  const { email, next } = parsed.data;
  if (!allowed(`req|${await clientIp()}`, 8, 10 * 60_000))
    return fail("rate_limited", "Too many requests");
  if ((await recentCodeCount(email, "login")) >= 4)
    return fail("rate_limited", "Too many codes requested");

  if (emailConfigured()) {
    try {
      const code = await issueStaffCode(email, "login");
      const sent = await sendEmail({
        to: email,
        subject: `Carreraa: ${code} — code de vérification / verification code`,
        react: <LoginCodeEmail code={code} />,
        idempotencyKey: `login-code-${email}-${Date.now()}`,
      });
      if (sent.ok) return ok({ email, via: "code" });
    } catch {
      /* fall through to the link email */
    }
  }
  const link = await requestEmailLink({ email, next });
  if (!link.ok) return link;
  return ok({ email, via: "link" });
}

/** Step 2: the emailed code. Creates the user on first use, then the session. */
export async function verifyLoginCode(
  input: unknown,
): Promise<ActionResult<{ next: string }>> {
  const parsed = z
    .object({
      email: emailSchema,
      code: otpSchema,
      next: z.string().max(300).optional(),
    })
    .safeParse(input);
  if (!parsed.success) return fail("invalid_code", "Invalid code");
  const { email, code, next } = parsed.data;
  if (
    !allowed(`ver|${await clientIp()}`, 20, 10 * 60_000) ||
    !allowed(`ver|${email}`, 8, 10 * 60_000)
  )
    return fail("rate_limited", "Too many attempts");
  if (!(await consumeStaffCode(email, code, "login")))
    return fail("invalid_code", "Invalid or expired code");
  const tokenHash = await mintSessionTokenHash(email);
  if (!tokenHash) return fail("unknown", "Could not start the session");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    type: "magiclink",
    token_hash: tokenHash,
  });
  if (error || !data.user)
    return fail("unknown", "Could not start the session");
  return ok({ next: safeNext(next) });
}
