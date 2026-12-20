import "server-only";
import { createHmac } from "node:crypto";
import { serverEnv } from "../env";
import {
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
 * CamPay mobile-money collection (MTN MoMo, Orange Money). The CamPay documentation could not
 * be read while this adapter was written (docs/DECISIONS.md D-070), so the endpoints below
 * follow CamPay's public API as published (token, collect, transaction status, JWT-signed
 * webhook). Run it against the demo host (CAMPAY_BASE_URL=https://demo.campay.net) and
 * check it against the current docs before enabling it as primary or fallback.
 * Every webhook is also re-checked with the status endpoint before an order is fulfilled.
 */
type Json = Record<string, unknown>;
const obj = (v: unknown): Json =>
  v && typeof v === "object" ? (v as Json) : {};
const str = (v: unknown): string | undefined =>
  typeof v === "string" && v ? v : undefined;

export function campayStatus(raw: unknown): ProviderStatus {
  switch (String(raw ?? "").toUpperCase()) {
    case "SUCCESSFUL":
    case "SUCCESS":
      return "succeeded";
    case "FAILED":
      return "failed";
    default:
      return "pending";
  }
}

let tokenCache: { token: string; at: number } | undefined;

async function token(): Promise<string> {
  const env = serverEnv();
  if (!env.CAMPAY_USERNAME || !env.CAMPAY_PASSWORD)
    throw new ProviderError("campay_not_configured");
  if (tokenCache && Date.now() - tokenCache.at < 4 * 60_000)
    return tokenCache.token;
  const res = await providerFetch(`${env.CAMPAY_BASE_URL}/api/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: env.CAMPAY_USERNAME,
      password: env.CAMPAY_PASSWORD,
    }),
  });
  const body = obj(await res.json().catch(() => ({})));
  const t = str(body.token);
  if (!res.ok || !t)
    throw new ProviderError(`campay_token_${res.status}`, res.status >= 500);
  tokenCache = { token: t, at: Date.now() };
  return t;
}

function base64url(input: string): string {
  return Buffer.from(input).toString("base64url");
}

/** Verifies an HS256 JWT and returns its payload. */
export function verifyHs256Jwt(jwt: string, key: string): Json {
  const parts = jwt.split(".");
  if (parts.length !== 3) throw new InvalidSignatureError();
  const [h, p, s] = parts as [string, string, string];
  const header = (() => {
    try {
      return obj(JSON.parse(Buffer.from(h, "base64url").toString("utf8")));
    } catch {
      throw new InvalidSignatureError();
    }
  })();
  if (header.alg !== "HS256") throw new InvalidSignatureError();
  const expected = createHmac("sha256", key)
    .update(`${h}.${p}`)
    .digest("base64url");
  if (!safeEqual(s, expected)) throw new InvalidSignatureError();
  try {
    return obj(JSON.parse(Buffer.from(p, "base64url").toString("utf8")));
  } catch {
    throw new InvalidSignatureError();
  }
}

export function signHs256Jwt(payload: Json, key: string): string {
  const h = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const p = base64url(JSON.stringify(payload));
  const s = createHmac("sha256", key).update(`${h}.${p}`).digest("base64url");
  return `${h}.${p}.${s}`;
}

export const campay: PaymentProvider = {
  name: "campay",
  supports: (c: PaymentChannel) => c === "mtn_momo" || c === "orange_money",

  async initiate(input: InitiateInput): Promise<InitiateResult> {
    if (!input.phone) throw new ProviderError("phone_required");
    const env = serverEnv();
    const res = await providerFetch(`${env.CAMPAY_BASE_URL}/api/collect/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Token ${await token()}`,
      },
      body: JSON.stringify({
        amount: String(input.amountMinor),
        currency: input.currency,
        from: input.phone.replace(/^\+/, ""),
        description: input.description,
        external_reference: input.orderId,
      }),
    });
    const body = obj(await res.json().catch(() => ({})));
    const ref = str(body.reference);
    if (!res.ok || !ref)
      throw new ProviderError(
        `campay_collect_${res.status}`,
        res.status >= 500,
      );
    return { providerRef: ref, status: "pending" };
  },

  async verify(providerRef: string): Promise<ProviderStatus> {
    const env = serverEnv();
    const res = await providerFetch(
      `${env.CAMPAY_BASE_URL}/api/transaction/${encodeURIComponent(providerRef)}/`,
      { headers: { Authorization: `Token ${await token()}` } },
    );
    if (!res.ok) throw new ProviderError(`campay_verify_${res.status}`, true);
    return campayStatus(obj(await res.json().catch(() => ({}))).status);
  },

  async parseWebhook(req: Request): Promise<WebhookEvent | null> {
    const key = serverEnv().CAMPAY_WEBHOOK_KEY;
    if (!key) throw new InvalidSignatureError();
    // CamPay notifies by GET with query parameters (POST bodies are accepted too).
    const url = new URL(req.url);
    const params: Json =
      req.method === "GET"
        ? Object.fromEntries(url.searchParams)
        : obj(await req.json().catch(() => ({})));
    const signature = str(params.signature);
    if (!signature) throw new InvalidSignatureError();
    const claims = verifyHs256Jwt(signature, key);
    const providerRef = str(claims.reference) ?? str(params.reference);
    if (
      !providerRef ||
      (str(params.reference) && str(params.reference) !== providerRef)
    )
      throw new InvalidSignatureError();
    const status = campayStatus(claims.status ?? params.status);
    if (status === "pending") return null;
    return {
      eventId: `${providerRef}:${status}`,
      providerRef,
      orderRef:
        str(claims.external_reference) ?? str(params.external_reference),
      status,
      raw: params,
    };
  },
};
