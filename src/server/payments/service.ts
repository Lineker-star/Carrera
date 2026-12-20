import "server-only";
import { publicEnv } from "@/lib/env";
import type { Json } from "@/types/database.types";
import { createAdminClient } from "../admin/client";
import { serverEnv } from "../env";
import { sendReceiptEmail } from "./receipt-email";
import { campay } from "./campay";
import { mock } from "./mock";
import { notchpay } from "./notchpay";
import {
  InvalidSignatureError,
  ProviderError,
  type PaymentChannel,
  type PaymentProvider,
  type ProviderName,
  type ProviderStatus,
} from "./provider";

const PROVIDERS: Record<ProviderName, PaymentProvider> = {
  notchpay,
  campay,
  mock,
};

export function getProvider(name: string): PaymentProvider | null {
  if (!(name in PROVIDERS)) return null;
  const p = PROVIDERS[name as ProviderName];
  if (p.name === "mock" && !mockAllowed()) return null;
  return p;
}

function mockAllowed() {
  return (
    process.env.NODE_ENV !== "production" ||
    process.env.ALLOW_MOCK_PAYMENTS === "1"
  );
}

function configured(name: ProviderName): boolean {
  const env = serverEnv();
  switch (name) {
    case "notchpay":
      return Boolean(env.NOTCHPAY_PUBLIC_KEY && env.NOTCHPAY_WEBHOOK_SECRET);
    case "campay":
      return Boolean(
        env.CAMPAY_USERNAME && env.CAMPAY_PASSWORD && env.CAMPAY_WEBHOOK_KEY,
      );
    case "mock":
      return mockAllowed() && Boolean(env.MOCK_WEBHOOK_SECRET);
  }
}

/** Providers able to take this channel, primary first. */
export function providersFor(channel: PaymentChannel): PaymentProvider[] {
  const env = serverEnv();
  const names = [env.PAYMENT_PROVIDER, env.PAYMENT_FALLBACK_PROVIDER].filter(
    (n): n is ProviderName => Boolean(n),
  );
  return names
    .filter((n, i) => names.indexOf(n) === i && configured(n))
    .map((n) => PROVIDERS[n])
    .filter((p) => p.supports(channel));
}

/** Channels the checkout can offer right now (at least one configured provider supports them). */
export function availableChannels(): PaymentChannel[] {
  return (["mtn_momo", "orange_money", "card"] as const).filter(
    (c) => providersFor(c).length > 0,
  );
}

export function feeFor(amountMinor: number): number {
  return Math.round((amountMinor * serverEnv().PAYMENT_FEE_BPS) / 10000);
}

type Settle = {
  status: "succeeded" | "failed" | "cancelled";
  changed: boolean;
};

/** Applies a final provider outcome to an order. Idempotent: safe to call from webhook, poll and cron. */
export async function settleOrder(
  orderId: string,
  outcome: Exclude<ProviderStatus, "pending">,
  reason?: string,
): Promise<Settle> {
  const admin = createAdminClient();
  if (outcome === "succeeded") {
    const { data: order } = await admin
      .from("orders")
      .select("amount_minor")
      .eq("id", orderId)
      .single();
    if (!order) throw new Error("order_not_found");
    const { data, error } = await admin.rpc("fulfil_order", {
      p_order: orderId,
      p_fee: feeFor(order.amount_minor),
    });
    if (error) throw new Error(error.message);
    const changed = (data as { already?: boolean } | null)?.already === false;
    if (changed) await sendReceiptEmail(orderId).catch(() => undefined);
    return { status: "succeeded", changed };
  }
  const { data, error } = await admin.rpc("fail_order", {
    p_order: orderId,
    p_status: outcome === "cancelled" ? "cancelled" : "failed",
    p_reason: reason,
  });
  if (error) throw new Error(error.message);
  return {
    status: outcome,
    changed: (data as { changed?: boolean } | null)?.changed === true,
  };
}

export type CheckoutInput = {
  order: {
    id: string;
    status: string;
    amount_minor: number;
    currency: string;
    provider_ref: string | null;
  };
  productName: string;
  channel: PaymentChannel;
  phone?: string;
  email?: string;
};

export type CheckoutResult =
  | { ok: true; status: ProviderStatus; redirectUrl?: string }
  | {
      ok: false;
      code: "payment_channel_unavailable" | "payment_provider_error";
    };

/** Starts the payment with the first provider that accepts it, falling back to the next one on failure. */
export async function startPayment(
  input: CheckoutInput,
): Promise<CheckoutResult> {
  const admin = createAdminClient();
  if (input.order.provider_ref) return { ok: true, status: "pending" }; // already started
  const providers = providersFor(input.channel);
  if (providers.length === 0)
    return { ok: false, code: "payment_channel_unavailable" };

  const callbackUrl = `${publicEnv().NEXT_PUBLIC_SITE_URL}/orders/${input.order.id}`;
  for (const provider of providers) {
    try {
      const res = await provider.initiate({
        orderId: input.order.id,
        amountMinor: input.order.amount_minor,
        currency: input.order.currency,
        channel: input.channel,
        phone: input.phone,
        email: input.email,
        description: input.productName.slice(0, 120),
        callbackUrl,
      });
      await admin
        .from("orders")
        .update({
          provider: provider.name,
          provider_ref: res.providerRef,
          channel: input.channel,
          phone_masked: input.phone
            ? `${input.phone.slice(0, 4)}•••${input.phone.slice(-2)}`
            : null,
        })
        .eq("id", input.order.id);
      if (res.status !== "pending") {
        await settleOrder(input.order.id, res.status);
      }
      return { ok: true, status: res.status, redirectUrl: res.redirectUrl };
    } catch (e) {
      if (!(e instanceof ProviderError)) throw e;
      console.error("payment_initiate_failed", provider.name, e.message);
    }
  }
  await settleOrder(input.order.id, "failed", "initiate_failed");
  return { ok: false, code: "payment_provider_error" };
}

/** Asks the provider for the order's state and settles it. Returns the resulting order status. */
export async function syncOrder(orderId: string): Promise<string> {
  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("id, status, provider, provider_ref")
    .eq("id", orderId)
    .single();
  if (!order) return "not_found";
  if (order.status !== "pending" || !order.provider || !order.provider_ref)
    return order.status;
  const provider = getProvider(order.provider);
  if (!provider) return order.status;
  const status = await provider.verify(order.provider_ref);
  if (status === "pending") return "pending";
  await settleOrder(order.id, status);
  return status === "succeeded" ? "succeeded" : status;
}

/** Webhook entry point shared by all providers. Returns the HTTP status to answer with. */
export async function handleWebhook(
  providerName: string,
  req: Request,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const provider = getProvider(providerName);
  if (!provider) return { status: 404, body: { error: "unknown_provider" } };
  let event;
  try {
    event = await provider.parseWebhook(req);
  } catch (e) {
    if (e instanceof InvalidSignatureError)
      return { status: 401, body: { error: "invalid_signature" } };
    throw e;
  }
  if (!event) return { status: 200, body: { ignored: true } };

  const admin = createAdminClient();
  // Order lookup: by the provider's reference, else by our own reference echoed back.
  let { data: order } = await admin
    .from("orders")
    .select("id, status, provider, provider_ref")
    .eq("provider", provider.name)
    .eq("provider_ref", event.providerRef)
    .maybeSingle();
  if (!order && event.orderRef && /^[0-9a-f-]{36}$/.test(event.orderRef)) {
    const res = await admin
      .from("orders")
      .select("id, status, provider, provider_ref")
      .eq("id", event.orderRef)
      .eq("provider", provider.name)
      .maybeSingle();
    order = res.data;
  }

  // Idempotency: one row per (provider, event). A repeated event is only reprocessed
  // when the first attempt never finished.
  const ins = await admin.from("payment_events").insert({
    provider: provider.name,
    event_id: event.eventId,
    order_id: order?.id ?? null,
    payload: (event.raw ?? {}) as NonNullable<Json>,
  });
  if (ins.error) {
    if (ins.error.code !== "23505") throw new Error(ins.error.message);
    const { data: prior } = await admin
      .from("payment_events")
      .select("processed_at")
      .eq("provider", provider.name)
      .eq("event_id", event.eventId)
      .single();
    if (prior?.processed_at) return { status: 200, body: { duplicate: true } };
  }
  if (!order) {
    // Unknown order: acknowledge so the provider stops retrying, keep the event for review.
    return { status: 200, body: { unmatched: true } };
  }

  // Never trust the webhook alone for real providers: confirm the state with the provider.
  let status: ProviderStatus = event.status;
  if (provider.name !== "mock") {
    try {
      status = await provider.verify(event.providerRef);
    } catch {
      return { status: 503, body: { error: "verify_failed" } }; // provider retries later
    }
  }
  if (status !== "pending") await settleOrder(order.id, status, "provider");
  await admin
    .from("payment_events")
    .update({ processed_at: new Date().toISOString(), order_id: order.id })
    .eq("provider", provider.name)
    .eq("event_id", event.eventId);
  return { status: 200, body: { ok: true } };
}

/** Cron: settle orders that are still pending after 10 minutes (lost webhooks, closed tabs). */
export async function reconcilePending(): Promise<{
  checked: number;
  settled: number;
  expired: number;
}> {
  const admin = createAdminClient();
  const tenMin = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data: rows } = await admin
    .from("orders")
    .select("id, created_at, provider_ref")
    .eq("status", "pending")
    .lt("created_at", tenMin)
    .order("created_at")
    .limit(100);
  let settled = 0;
  let expired = 0;
  for (const o of rows ?? []) {
    try {
      const s = await syncOrder(o.id);
      if (s !== "pending") {
        settled++;
        continue;
      }
    } catch {
      // provider unreachable: try again on the next run
    }
    const age = Date.now() - new Date(o.created_at).getTime();
    if (!o.provider_ref || age > 24 * 3600_000) {
      await settleOrder(
        o.id,
        "cancelled",
        o.provider_ref ? "expired" : "never_started",
      );
      expired++;
    }
  }
  return { checked: rows?.length ?? 0, settled, expired };
}
