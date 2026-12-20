import "server-only";
import { serverEnv } from "../env";
import {
  hmacHex,
  InvalidSignatureError,
  safeEqual,
  type InitiateInput,
  type InitiateResult,
  type PaymentChannel,
  type PaymentProvider,
  type ProviderStatus,
  type WebhookEvent,
} from "./provider";

/**
 * Offline sandbox provider for tests and demos; refused in production. The outcome is
 * encoded in the provider reference from the last digits of the phone number:
 *   …00 → fails, …11 → stays pending until a signed webhook arrives, …22 → cancelled,
 *   anything else → succeeds on the first status check.
 * Card payments succeed. Webhooks are signed with MOCK_WEBHOOK_SECRET (x-mock-signature).
 */
function outcomeFor(input: { phone?: string; channel: PaymentChannel }) {
  const tail = (input.phone ?? "").slice(-2);
  if (tail === "00") return "failed";
  if (tail === "11") return "pending";
  if (tail === "22") return "cancelled";
  return "succeeded";
}

export const mock: PaymentProvider = {
  name: "mock",
  supports: () => true,

  async initiate(input: InitiateInput): Promise<InitiateResult> {
    const outcome = outcomeFor(input);
    return {
      providerRef: `mock_${outcome}_${input.orderId}`,
      status: "pending",
    };
  },

  async verify(providerRef: string): Promise<ProviderStatus> {
    const m = /^mock_(succeeded|failed|cancelled|pending)_/.exec(providerRef);
    return (m?.[1] as ProviderStatus | undefined) ?? "failed";
  },

  async parseWebhook(req: Request): Promise<WebhookEvent | null> {
    const secret = serverEnv().MOCK_WEBHOOK_SECRET;
    if (!secret) throw new InvalidSignatureError();
    const raw = await req.text();
    if (
      !safeEqual(
        req.headers.get("x-mock-signature") ?? "",
        hmacHex(secret, raw),
      )
    )
      throw new InvalidSignatureError();
    const body = JSON.parse(raw) as {
      eventId?: string;
      providerRef?: string;
      status?: ProviderStatus;
    };
    if (!body.eventId || !body.providerRef || !body.status) return null;
    return {
      eventId: body.eventId,
      providerRef: body.providerRef,
      status: body.status,
      raw: body,
    };
  },
};
