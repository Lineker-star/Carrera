import { z } from "zod";

/**
 * Zod-validated environment. Public values are safe for the browser; server
 * values are read through `src/server/env.ts` (server-only).
 */

const publicSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  /** Cloudflare Turnstile site key. Leave empty only if Supabase CAPTCHA is off. */
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1).optional(),
  /** Show the Google button only once the provider is configured in Supabase. */
  /** VAPID public key for web push (base64url). Leave empty to hide the push switch. */
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().min(40).optional(),
  /** Public contact address shown on the legal pages. */
  NEXT_PUBLIC_SUPPORT_EMAIL: z.email().optional(),
  NEXT_PUBLIC_ACADEXXA_URL: z.url().optional(),
  NEXT_PUBLIC_ONEVILLAGE_URL: z.url().optional(),
  /** Store / download links for the native wrappers. Leave empty until each build is published. */
  NEXT_PUBLIC_PLAY_STORE_URL: z.url().optional(),
  NEXT_PUBLIC_ANDROID_APK_URL: z.url().optional(),
  NEXT_PUBLIC_APP_STORE_URL: z.url().optional(),
  NEXT_PUBLIC_GOOGLE_AUTH_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
});

const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  ADMIN_EMAIL: z.email().optional(),
  /** Secret path segment of the staff password sign-in link (min 32 chars). */
  ADMIN_ACCESS_TOKEN: z.string().min(32).optional(),
  /** Staff sign-in second factor (emailed code). Set to off only until custom SMTP can deliver codes. */
  ADMIN_2FA: z.enum(["on", "off"]).default("on"),
  /** Ed25519 private key, base64 PKCS#8 DER. Signs credentials; never leaves the server. */
  CREDENTIAL_SIGNING_KEY: z.string().min(40).optional(),
  CREDENTIAL_KEY_ID: z.string().min(1).default("k1"),
  /** AI provider. `mock` is a deterministic offline model for tests and demos; refused in production. */
  AI_PROVIDER: z
    .enum(["google", "groq", "openrouter", "openai", "mock"])
    .optional(),
  AI_MODEL_CHAT: z.string().min(1).optional(),
  AI_MODEL_FAST: z.string().min(1).optional(),
  AI_MODEL_EMBED: z.string().min(1).optional(),
  /** Embedding provider when the chat provider has no embedding API (groq/openrouter). */
  AI_EMBED_PROVIDER: z.enum(["google", "openai"]).optional(),
  AI_EMBED_DIM: z.coerce.number().int().default(768),
  /** Global kill-switch: AI calls stop once this month's spend reaches the budget. */
  AI_MONTHLY_BUDGET_USD: z.coerce.number().positive().default(50),
  AI_PRICE_IN_PER_M: z.coerce.number().nonnegative().optional(),
  AI_PRICE_OUT_PER_M: z.coerce.number().nonnegative().optional(),
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().min(1).optional(),
  GROQ_API_KEY: z.string().min(1).optional(),
  OPENROUTER_API_KEY: z.string().min(1).optional(),
  OPENAI_API_KEY: z.string().min(1).optional(),
  /** Optional dedicated secret that encrypts AI provider keys saved in the admin console. */
  AI_SETTINGS_SECRET: z.string().min(24).optional(),
  /** Shared secret for scheduled routes such as /api/cron/embeddings. */
  CRON_SECRET: z.string().min(16).optional(),
  /** Primary payment provider. `mock` is an offline sandbox for tests; refused in production. */
  PAYMENT_PROVIDER: z.enum(["notchpay", "campay", "mock"]).optional(),
  /** Used when the primary provider refuses to start a payment. */
  PAYMENT_FALLBACK_PROVIDER: z.enum(["notchpay", "campay"]).optional(),
  NOTCHPAY_PUBLIC_KEY: z.string().min(1).optional(),
  /** Notch Pay webhook hash key (Business suite > Settings > API keys). */
  NOTCHPAY_WEBHOOK_SECRET: z.string().min(8).optional(),
  CAMPAY_USERNAME: z.string().min(1).optional(),
  CAMPAY_PASSWORD: z.string().min(1).optional(),
  CAMPAY_BASE_URL: z.url().default("https://demo.campay.net"),
  CAMPAY_WEBHOOK_KEY: z.string().min(8).optional(),
  /** Shared secret that signs sandbox webhooks of the mock provider. */
  MOCK_WEBHOOK_SECRET: z.string().min(16).optional(),
  /** Estimated provider fee in basis points, recorded on the ledger when the provider does not report one. */
  PAYMENT_FEE_BPS: z.coerce.number().int().min(0).max(1000).default(200),
  /** SMS notifications and USSD: "android_gateway" in the pilot (see supabase/functions/send-sms). */
  SMS_PROVIDER: z.string().min(2).optional(),
  SMS_GATEWAY_URL: z.url().optional(),
  SMS_GATEWAY_USER: z.string().min(1).optional(),
  SMS_GATEWAY_TOKEN: z.string().min(1).optional(),
  /** WhatsApp Cloud API (Meta). Leave empty to hide the WhatsApp channel and disable the bot. */
  WHATSAPP_TOKEN: z.string().min(10).optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().min(5).optional(),
  /** App secret: verifies the X-Hub-Signature-256 header of inbound webhooks. */
  WHATSAPP_APP_SECRET: z.string().min(8).optional(),
  /** Token you type in Meta's webhook setup; answers the GET verification challenge. */
  WHATSAPP_VERIFY_TOKEN: z.string().min(8).optional(),
  /** Approved template used for outbound notifications outside the 24h service window. */
  WHATSAPP_TEMPLATE_NAME: z.string().min(1).optional(),
  /** Shared secret in the USSD callback URL (?secret=...). */
  USSD_SECRET: z.string().min(16).optional(),
  ANDROID_PACKAGE_NAME: z.string().min(3).default("site.carreraa.app"),
  /** Comma separated SHA-256 certificate fingerprints of the Android signing key(s). */
  ANDROID_SHA256_FINGERPRINTS: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().min(20).optional(),
  /** mailto: or https: contact for push services, e.g. mailto:ops@your-domain */
  VAPID_SUBJECT: z.string().min(8).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(3).default("Carreraa <noreply@carreraa.site>"),
  /** Sender for staff codes. Resend lets onboarding@resend.dev email only the Resend account owner (no domain needed). */
  STAFF_EMAIL_FROM: z.string().min(3).optional(),
  /** PostHog project API key (server-side capture; no browser SDK, no cookies). */
  POSTHOG_KEY: z.string().min(8).optional(),
  POSTHOG_HOST: z.url().default("https://eu.i.posthog.com"),
  /** Pseudonymises user ids before they leave the platform. Falls back to CRON_SECRET. */
  ANALYTICS_SALT: z.string().min(16).optional(),
  SENTRY_DSN: z.url().optional(),
});

export type PublicEnv = z.infer<typeof publicSchema>;
export type ServerEnv = z.infer<typeof serverSchema>;

export function parsePublicEnv(
  source: Record<string, string | undefined>,
): PublicEnv {
  const result = publicSchema.safeParse(source);
  if (!result.success) {
    throw new Error(
      `Invalid public environment: ${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}

export function parseServerEnv(
  source: Record<string, string | undefined>,
): ServerEnv {
  const cleaned = Object.fromEntries(
    Object.entries(source).map(([k, v]) => [k, v === "" ? undefined : v]),
  );
  const result = serverSchema.safeParse(cleaned);
  if (!result.success) {
    throw new Error(
      `Invalid server environment: ${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}

/** Public values. Next.js only inlines literal `process.env.NEXT_PUBLIC_*` reads. */
export function publicEnv(): PublicEnv {
  return parsePublicEnv({
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY:
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined,
    NEXT_PUBLIC_VAPID_PUBLIC_KEY:
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || undefined,
    NEXT_PUBLIC_SUPPORT_EMAIL:
      process.env.NEXT_PUBLIC_SUPPORT_EMAIL || undefined,
    NEXT_PUBLIC_PLAY_STORE_URL:
      process.env.NEXT_PUBLIC_PLAY_STORE_URL || undefined,
    NEXT_PUBLIC_ANDROID_APK_URL:
      process.env.NEXT_PUBLIC_ANDROID_APK_URL || undefined,
    NEXT_PUBLIC_APP_STORE_URL:
      process.env.NEXT_PUBLIC_APP_STORE_URL || undefined,
    NEXT_PUBLIC_GOOGLE_AUTH_ENABLED:
      process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED || undefined,
  });
}
