import "server-only";
import { serverEnv } from "../env";
import {
  hmacHex,
  InvalidSignatureError,
  ProviderError,
  providerFetch,
  safeEqual,
  type InitiateInput,
  type InitiateResult,
  type PaymentChannel,
  type PaymentProvider,
  type ProviderStatus,
  type WebhookEvent,
} from "./provider";

/**
 * Notch Pay (https://developer.notchpay.co). One host serves sandbox and live: the mode
 * follows the key (pk_test_… vs pk_live_…). The public key goes in the Authorization header.
 * The response envelope differs between the guides and the OpenAPI file, so the parsers
 * below accept every documented shape.
 */
const BASE = "https://api.notchpay.co";
const CHANNEL: Record<"mtn_momo" | "orange_money", string> = {
  mtn_momo: "cm.mtn",
  orange_money: "cm.orange",
};

type Json = Record<string, unknown>;
const obj = (v: unknown): Json =>
  v && typeof v === "object" ? (v as Json) : {};
const str = (v: unknown): string | undefined =>
  typeof v === "string" && v ? v : undefined;

export function notchStatus(raw: unknown): ProviderStatus {
  switch (String(raw ?? "").toLowerCase()) {
    case "complete":
    case "completed":
    case "success":
    case "successful":
      return "succeeded";
    case "failed":
    case "expired":
    case "rejected":
      return "failed";
    case "canceled":
    case "cancelled":
      return "cancelled";
    default:
      return "pending";
  }
}

function transactionOf(body: Json): Json {
  const data = obj(body.data);
  const t = body.transaction;
  if (t && typeof t === "object") return obj(t);
  return obj(data.transaction ?? data.payment ?? data);
}

function referenceOf(body: Json): string | undefined {
  const t = body.transaction;
  if (typeof t === "string") return t;
  return str(transactionOf(body).reference) ?? str(transactionOf(body).id);
}

function headers(): HeadersInit {
  const key = serverEnv().NOTCHPAY_PUBLIC_KEY;
  if (!key) throw new ProviderError("notchpay_not_configured");
  return {
    Authorization: key,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

export const notchpay: PaymentProvider = {
  name: "notchpay",
  supports: (c: PaymentChannel) =>
    c === "mtn_momo" || c === "orange_money" || c === "card",

  async initiate(input: InitiateInput): Promise<InitiateResult> {
    const res = await providerFetch(`${BASE}/payments`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        amount: input.amountMinor,
        currency: input.currency,
        phone: input.phone,
        email: input.email,
        description: input.description,
        reference: input.orderId,
        callback: input.callbackUrl,
      }),
    });
    const body = obj(await res.json().catch(() => ({})));
    const ref = referenceOf(body);
    if (!res.ok || !ref)
      throw new ProviderError(
        `notchpay_initialize_${res.status}`,
        res.status >= 500,
      );

    if (input.channel === "card") {
      const url =
        str(body.authorization_url) ?? str(obj(body.data).authorization_url);
      if (!url) throw new ProviderError("notchpay_no_checkout_url");
      return { providerRef: ref, redirectUrl: url, status: "pending" };
    }

    const url = `${BASE}/payments/${encodeURIComponent(ref)}`;
    const charge = {
      headers: headers(),
      body: JSON.stringify({
        channel: CHANNEL[input.channel],
        data: { phone: input.phone },
      }),
    };
    // The OpenAPI file documents PUT, the mobile-money guide POST: try PUT, fall back on 404/405.
    let r = await providerFetch(url, { method: "PUT", ...charge });
    if (r.status === 404 || r.status === 405)
      r = await providerFetch(url, { method: "POST", ...charge });
    if (!r.ok)
      throw new ProviderError(`notchpay_charge_${r.status}`, r.status >= 500);
    return { providerRef: ref, status: "pending" };
  },

  async verify(providerRef: string): Promise<ProviderStatus> {
    const res = await providerFetch(
      `${BASE}/payments/${encodeURIComponent(providerRef)}`,
      { method: "GET", headers: headers() },
    );
    if (!res.ok) throw new ProviderError(`notchpay_verify_${res.status}`, true);
    const body = obj(await res.json().catch(() => ({})));
    return notchStatus(transactionOf(body).status);
  },

  async parseWebhook(req: Request): Promise<WebhookEvent | null> {
    const secret = serverEnv().NOTCHPAY_WEBHOOK_SECRET;
    if (!secret) throw new InvalidSignatureError();
    const raw = await req.text();
    const sig = req.headers.get("x-notch-signature") ?? "";
    let parsed: Json;
    try {
      parsed = obj(JSON.parse(raw));
    } catch {
      throw new InvalidSignatureError();
    }
    // The docs sign "the raw JSON string"; their Node sample re-serialises the parsed body.
    const ok =
      safeEqual(sig, hmacHex(secret, raw)) ||
      safeEqual(sig, hmacHex(secret, JSON.stringify(parsed)));
    if (!ok) throw new InvalidSignatureError();

    const type = str(parsed.type) ?? str(parsed.event) ?? "";
    const t = transactionOf(parsed);
    const providerRef = str(t.reference) ?? str(t.id);
    if (!providerRef) return null;
    const status: ProviderStatus | null =
      type === "payment.complete"
        ? "succeeded"
        : type === "payment.failed" || type === "payment.expired"
          ? "failed"
          : type === "payment.canceled"
            ? "cancelled"
            : null;
    if (!status) return null;
    return {
      eventId: `${type}:${providerRef}`,
      providerRef,
      orderRef: str(t.merchant_reference) ?? str(t.reference),
      status,
      raw: parsed,
    };
  },
};
