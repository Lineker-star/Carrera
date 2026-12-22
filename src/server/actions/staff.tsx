"use server";

import { createClient as createPlainClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { z } from "zod";
import { publicEnv } from "@/lib/env";
import { fail, ok, type ActionResult } from "@/lib/result";
import {
  clearPasswordVerified,
  markPasswordVerified,
  passwordVerifiedEmail,
} from "../auth/staff-session";
import { validStaffToken } from "../auth/staff-token";
import {
  consumeStaffCode,
  issueStaffCode,
  mintSessionTokenHash,
} from "../admin/staff-codes";
import { emailConfigured, sendEmail } from "../email/send";
import { StaffCodeEmail } from "../email/staff-code";
import { serverEnv } from "../env";
import { createClient } from "../supabase/server";

const STAFF_ROLES = ["admin", "moderator", "support", "finance"];
const tokenField = z.string().min(16).max(128);
const captchaField = z.string().min(1).max(4096).optional();

const attempts = new Map<string, number[]>();
/** Best-effort throttle (per instance); Supabase adds its own limits on top. */
function allowed(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const hits = (attempts.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= max) return false;
  hits.push(now);
  attempts.set(key, hits);
  if (attempts.size > 5000) attempts.clear();
  return true;
}

async function clientIp(): Promise<string> {
  return (
    (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"
  );
}

function plainClient() {
  const env = publicEnv();
  return createPlainClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

const generic = () => fail("invalid_credentials", "Invalid credentials");

/**
 * Step 1 of 2: password. No session is created here; the signed cookie only proves the password was
 * right so that the emailed code (step 2) is required as a second factor.
 */
export async function staffSignIn(
  input: unknown,
): Promise<ActionResult<{ step: "code" } | { step: "done"; next: string }>> {
  const parsed = z
    .object({
      token: tokenField,
      email: z.email().max(254),
      password: z.string().min(1).max(200),
      captchaToken: captchaField,
    })
    .safeParse(input);
  if (!parsed.success || !validStaffToken(parsed.data.token)) return generic();
  const email = parsed.data.email.toLowerCase();
  // the staff link is for the owner account only
  const owner = serverEnv().ADMIN_EMAIL?.toLowerCase();
  if (!owner || email !== owner) return generic();
  if (!allowed(`pw|${await clientIp()}|${email}`, 5, 15 * 60_000))
    return fail("rate_limited", "Too many attempts");

  // second factor disabled by the owner: a normal password sign-in that sets the real session
  const second = serverEnv().ADMIN_2FA === "on";
  const supabase = second ? plainClient() : await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: parsed.data.password,
    options: { captchaToken: parsed.data.captchaToken },
  });
  if (error?.code === "captcha_failed")
    return fail("captcha_failed", "Captcha check failed");
  if (error || !data.user) return generic();
  const { data: roles } = await supabase
    .from("platform_roles")
    .select("role")
    .eq("user_id", data.user.id);
  const isStaff = (roles ?? []).some((r) => STAFF_ROLES.includes(r.role));
  if (!second) {
    if (isStaff) return ok({ step: "done", next: "/admin" });
    await supabase.auth.signOut();
    return generic();
  }
  await supabase.auth.signOut(); // discard the single-factor session
  if (!isStaff) return generic();
  await markPasswordVerified(email);
  return ok({ step: "code" });
}

/** Emails a one-time code to the verified staff address. Needs the password step first. */
export async function staffSendCode(
  input: unknown,
): Promise<ActionResult<{ sent: true }>> {
  const parsed = z.object({ token: tokenField }).safeParse(input);
  if (!parsed.success || !validStaffToken(parsed.data.token)) return generic();
  const email = await passwordVerifiedEmail();
  if (!email) return fail("session_expired", "Start again");
  if (!emailConfigured())
    return fail("email_not_configured", "Email delivery is not configured");
  if (!allowed(`send|${email}`, 4, 10 * 60_000))
    return fail("rate_limited", "Too many codes requested");
  let code: string;
  try {
    code = await issueStaffCode(email);
  } catch {
    return fail("send_failed", "Could not create the code");
  }
  const sent = await sendEmail({
    to: email,
    subject: `Carreraa: ${code} — code de connexion / sign-in code`,
    react: <StaffCodeEmail code={code} />,
    idempotencyKey: `staff-code-${email}-${Date.now()}`,
    from: serverEnv().STAFF_EMAIL_FROM,
  });
  if (!sent.ok) return fail("send_failed", "Could not send the code");
  return ok({ sent: true });
}

/** Step 2 of 2: the emailed code. Creates the real session only when both factors check out. */
export async function staffVerifyCode(
  input: unknown,
): Promise<ActionResult<{ next: string }>> {
  const parsed = z
    .object({
      token: tokenField,
      code: z
        .string()
        .trim()
        .regex(/^\d{6}$/),
    })
    .safeParse(input);
  if (!parsed.success || !validStaffToken(parsed.data.token)) return generic();
  const email = await passwordVerifiedEmail();
  if (!email) return fail("session_expired", "Start again");
  if (!allowed(`verify|${email}`, 8, 10 * 60_000))
    return fail("rate_limited", "Too many attempts");
  if (!(await consumeStaffCode(email, parsed.data.code))) return generic();

  const tokenHash = await mintSessionTokenHash(email);
  if (!tokenHash) return generic();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    type: "magiclink",
    token_hash: tokenHash,
  });
  if (error || !data.user) return generic();
  const { data: roles } = await supabase
    .from("platform_roles")
    .select("role")
    .eq("user_id", data.user.id);
  if (!(roles ?? []).some((r) => STAFF_ROLES.includes(r.role))) {
    await supabase.auth.signOut();
    return generic();
  }
  await clearPasswordVerified();
  return ok({ next: "/admin" });
}
