"use server";

import type { AuthError } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import {
  requestEmailLinkSchema,
  requestPhoneOtpSchema,
  verifyPhoneOtpSchema,
} from "@/features/auth/schemas";
import { redirect } from "@/i18n/navigation";
import { publicEnv } from "@/lib/env";
import { maskPhone } from "@/lib/phone";
import { fail, ok, type ActionResult } from "@/lib/result";
import { safeNext } from "@/lib/safe-next";
import {
  clearPendingPhone,
  getPendingPhone,
  setPendingPhone,
} from "../auth/otp-cookie";
import { createClient } from "../supabase/server";

function mapAuthError(error: AuthError): ActionResult<never> {
  switch (error.code) {
    case "over_sms_send_rate_limit":
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return fail("rate_limited", error.message);
    case "otp_expired":
    case "otp_disabled":
      return fail("code_expired", error.message);
    case "captcha_failed":
      return fail("captcha_failed", error.message);
    case "validation_failed":
    case "phone_provider_disabled":
      return fail("invalid_input", error.message);
    default:
      return error.status === 403 ||
        error.message.toLowerCase().includes("token")
        ? fail("invalid_code", error.message)
        : fail("unknown", error.message);
  }
}

export async function requestPhoneOtp(
  input: unknown,
): Promise<ActionResult<{ masked: string }>> {
  const parsed = requestPhoneOtpSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_phone", "Invalid phone number");
  const { phone, captchaToken } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    phone,
    options: { captchaToken, shouldCreateUser: true },
  });
  if (error) return mapAuthError(error);
  await setPendingPhone(phone);
  return ok({ masked: maskPhone(phone) });
}

/** Resend uses the phone remembered in the httpOnly cookie. */
export async function resendPhoneOtp(input: {
  captchaToken?: string;
}): Promise<ActionResult<{ masked: string }>> {
  const phone = await getPendingPhone();
  if (!phone) return fail("session_expired", "Start again");
  return requestPhoneOtp({ phone, captchaToken: input.captchaToken });
}

export async function verifyPhoneOtp(
  input: unknown,
): Promise<ActionResult<{ next: string }>> {
  const parsed = verifyPhoneOtpSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_code", "Invalid code");
  const phone = await getPendingPhone();
  if (!phone) return fail("session_expired", "Start again");
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    phone,
    token: parsed.data.code,
    type: "sms",
  });
  if (error) return mapAuthError(error);
  await clearPendingPhone();
  return ok({ next: safeNext(parsed.data.next) });
}

export async function requestEmailLink(
  input: unknown,
): Promise<ActionResult<{ email: string }>> {
  const parsed = requestEmailLinkSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_email", "Invalid email");
  const { email, captchaToken, next } = parsed.data;
  const locale = await getLocale();
  const origin =
    (await headers()).get("origin") ?? publicEnv().NEXT_PUBLIC_SITE_URL;
  const redirectTo = `${origin}/auth/callback?next=${encodeURIComponent(
    `/${locale}${safeNext(next)}`,
  )}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      captchaToken,
      emailRedirectTo: redirectTo,
      shouldCreateUser: true,
    },
  });
  if (error) return mapAuthError(error);
  return ok({ email });
}

export async function startGoogleSignIn(input: {
  next?: string;
}): Promise<ActionResult<{ url: string }>> {
  if (!publicEnv().NEXT_PUBLIC_GOOGLE_AUTH_ENABLED) {
    return fail("provider_disabled", "Google sign-in is not enabled");
  }
  const locale = await getLocale();
  const origin =
    (await headers()).get("origin") ?? publicEnv().NEXT_PUBLIC_SITE_URL;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(
        `/${locale}${safeNext(input.next)}`,
      )}`,
    },
  });
  if (error || !data.url) return fail("unknown", error?.message ?? "No URL");
  return ok({ url: data.url });
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const locale = await getLocale();
  redirect({ href: "/", locale });
}
