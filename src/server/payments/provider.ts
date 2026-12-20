import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export type PaymentChannel = "mtn_momo" | "orange_money" | "card";
export type ProviderName = "notchpay" | "campay" | "mock";
export type ProviderStatus = "pending" | "succeeded" | "failed" | "cancelled";

export type InitiateInput = {
  orderId: string;
  amountMinor: number;
  currency: string;
  channel: PaymentChannel;
  /** E.164, required for mobile money. */
  phone?: string;
  email?: string;
  description: string;
  callbackUrl: string;
};

export type InitiateResult = {
  providerRef: string;
  /** Hosted page (card payments). */
  redirectUrl?: string;
  status: ProviderStatus;
};

export type WebhookEvent = {
  /** Unique per provider event; the idempotency key of the webhook. */
  eventId: string;
  providerRef: string;
  /** Our own reference when the provider echoes it (used when the provider ref is unknown). */
  orderRef?: string;
  status: ProviderStatus;
  raw: unknown;
};

export class InvalidSignatureError extends Error {
  constructor() {
    super("invalid_signature");
  }
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly retryable = false,
  ) {
    super(message);
  }
}

export interface PaymentProvider {
  readonly name: ProviderName;
  supports(channel: PaymentChannel): boolean;
  initiate(input: InitiateInput): Promise<InitiateResult>;
  verify(providerRef: string): Promise<ProviderStatus>;
  /** MUST verify the signature and throw InvalidSignatureError otherwise. Returns null for events we ignore. */
  parseWebhook(req: Request): Promise<WebhookEvent | null>;
}

/** Constant-time comparison of two hex/base64 strings. */
export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function hmacHex(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

/** fetch with a hard timeout so a slow provider never hangs a request. */
export async function providerFetch(
  url: string,
  init: RequestInit,
  timeoutMs = 15000,
): Promise<Response> {
  try {
    return await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new ProviderError("provider_unreachable", true);
  }
}
