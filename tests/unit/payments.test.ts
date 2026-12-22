// @vitest-environment node
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cameroonOperator } from "@/lib/phone";
import { currencyDigits, minorToMajor } from "@/lib/money";
import { checkoutSchema, payoutSchema } from "@/features/payments/schemas";

const ENV = {
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
  NOTCHPAY_PUBLIC_KEY: "pk_test_abc",
  NOTCHPAY_WEBHOOK_SECRET: "hsk_test_secret_value",
  CAMPAY_USERNAME: "user",
  CAMPAY_PASSWORD: "pass",
  CAMPAY_WEBHOOK_KEY: "campay-webhook-key",
  MOCK_WEBHOOK_SECRET: "mock-webhook-secret-0123456789",
};

async function load() {
  vi.resetModules();
  for (const [k, v] of Object.entries(ENV)) vi.stubEnv(k, v);
  return {
    notch: (await import("@/server/payments/notchpay")).notchpay,
    notchStatus: (await import("@/server/payments/notchpay")).notchStatus,
    campay: await import("@/server/payments/campay"),
    mock: (await import("@/server/payments/mock")).mock,
    provider: await import("@/server/payments/provider"),
  };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const INPUT = {
  orderId: "11111111-1111-1111-1111-111111111111",
  amountMinor: 5000,
  currency: "XAF",
  channel: "mtn_momo" as const,
  phone: "+237670000000",
  description: "Carreraa Plus",
  callbackUrl: "https://carrera.test/orders/1",
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("money and phone helpers", () => {
  it("keeps XAF whole and scales other currencies", () => {
    expect(minorToMajor(5000, "XAF")).toBe(5000);
    expect(minorToMajor(1999, "USD")).toBe(19.99);
    expect(currencyDigits("XAF")).toBe(0);
    expect(currencyDigits("USD")).toBe(2);
  });
  it("detects the Cameroon mobile money operator from the prefix", () => {
    expect(cameroonOperator("+237670000000")).toBe("mtn_momo");
    expect(cameroonOperator("+237652000000")).toBe("mtn_momo");
    expect(cameroonOperator("+237682000000")).toBe("mtn_momo");
    expect(cameroonOperator("+237690000000")).toBe("orange_money");
    expect(cameroonOperator("+237655000000")).toBe("orange_money");
    expect(cameroonOperator("+237686000000")).toBe("orange_money");
    expect(cameroonOperator("+237660000000")).toBeNull();
    expect(cameroonOperator("+33612345678")).toBeNull();
  });
  it("validates checkout and payout input", () => {
    const base = {
      productId: "11111111-1111-4111-8111-111111111111",
      idempotencyKey: "abcdefgh1234",
    };
    expect(
      checkoutSchema.safeParse({ ...base, channel: "mtn_momo" }).success,
    ).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, channel: "card" }).success).toBe(
      true,
    );
    expect(
      checkoutSchema.safeParse({
        ...base,
        channel: "mtn_momo",
        phone: "670000000",
      }).success,
    ).toBe(true);
    expect(
      payoutSchema.safeParse({
        amount: 4000,
        method: "mtn_momo",
        phone: "670000000",
      }).success,
    ).toBe(false);
    expect(
      payoutSchema.safeParse({
        amount: 5000,
        method: "mtn_momo",
        phone: "670000000",
      }).success,
    ).toBe(true);
  });
});

describe("Notch Pay adapter", () => {
  beforeEach(() => vi.unstubAllGlobals());

  it("initialises then charges a mobile money payment", async () => {
    const { notch } = await load();
    const calls: {
      url: string;
      method: string;
      body: unknown;
      auth: string;
    }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        calls.push({
          url,
          method: String(init.method),
          body: JSON.parse(String(init.body)),
          auth: String((init.headers as Record<string, string>).Authorization),
        });
        return calls.length === 1
          ? json(
              { status: "Accepted", transaction: { reference: "trx.abc" } },
              201,
            )
          : json({ status: "Accepted", code: 202 }, 202);
      }),
    );
    const res = await notch.initiate(INPUT);
    expect(res).toEqual({ providerRef: "trx.abc", status: "pending" });
    expect(calls[0]).toMatchObject({
      url: "https://api.notchpay.co/payments",
      method: "POST",
      auth: "pk_test_abc",
      body: { amount: 5000, currency: "XAF", reference: INPUT.orderId },
    });
    expect(calls[1]).toMatchObject({
      url: "https://api.notchpay.co/payments/trx.abc",
      body: { channel: "cm.mtn", data: { phone: "+237670000000" } },
    });
  });

  it("falls back to POST when the charge endpoint rejects PUT", async () => {
    const { notch } = await load();
    const methods: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit) => {
        methods.push(String(init.method));
        if (methods.length === 1) return json({ transaction: "trx.zzz" }, 201);
        return methods.length === 2 ? json({}, 405) : json({}, 202);
      }),
    );
    await notch.initiate({ ...INPUT, channel: "orange_money" });
    expect(methods).toEqual(["POST", "PUT", "POST"]);
  });

  it("returns the hosted page for card payments", async () => {
    const { notch } = await load();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json(
          {
            transaction: { reference: "trx.card" },
            authorization_url: "https://pay.test/x",
          },
          201,
        ),
      ),
    );
    const res = await notch.initiate({
      ...INPUT,
      channel: "card",
      phone: undefined,
    });
    expect(res.redirectUrl).toBe("https://pay.test/x");
  });

  it("maps provider statuses", async () => {
    const { notchStatus } = await load();
    expect(notchStatus("complete")).toBe("succeeded");
    expect(notchStatus("failed")).toBe("failed");
    expect(notchStatus("expired")).toBe("failed");
    expect(notchStatus("canceled")).toBe("cancelled");
    expect(notchStatus("pending")).toBe("pending");
    expect(notchStatus("processing")).toBe("pending");
  });

  it("verifies a payment through the status endpoint", async () => {
    const { notch } = await load();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ transaction: { status: "complete" } })),
    );
    await expect(notch.verify("trx.abc")).resolves.toBe("succeeded");
  });

  function signed(body: object, secret = ENV.NOTCHPAY_WEBHOOK_SECRET) {
    const raw = JSON.stringify(body);
    return new Request("https://carrera.test/api/webhooks/notchpay", {
      method: "POST",
      body: raw,
      headers: {
        "x-notch-signature": createHmac("sha256", secret)
          .update(raw)
          .digest("hex"),
      },
    });
  }

  it("accepts a correctly signed webhook", async () => {
    const { notch } = await load();
    const ev = await notch.parseWebhook(
      signed({
        type: "payment.complete",
        data: { reference: "trx.abc", merchant_reference: INPUT.orderId },
      }),
    );
    expect(ev).toMatchObject({
      eventId: "payment.complete:trx.abc",
      providerRef: "trx.abc",
      status: "succeeded",
    });
  });

  it("rejects a forged or unsigned webhook", async () => {
    const { notch, provider } = await load();
    await expect(
      notch.parseWebhook(
        signed(
          { type: "payment.complete", data: { reference: "x" } },
          "wrong-secret-value",
        ),
      ),
    ).rejects.toBeInstanceOf(provider.InvalidSignatureError);
    await expect(
      notch.parseWebhook(
        new Request("https://carrera.test/api/webhooks/notchpay", {
          method: "POST",
          body: "{}",
        }),
      ),
    ).rejects.toBeInstanceOf(provider.InvalidSignatureError);
  });

  it("ignores events it does not act on", async () => {
    const { notch } = await load();
    expect(
      await notch.parseWebhook(
        signed({ type: "payment.created", data: { reference: "x" } }),
      ),
    ).toBeNull();
  });
});

describe("CamPay adapter", () => {
  it("gets a token then starts a collection", async () => {
    const { campay } = await load();
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        urls.push(url);
        if (url.endsWith("/api/token/")) return json({ token: "tok" });
        expect((init.headers as Record<string, string>).Authorization).toBe(
          "Token tok",
        );
        expect(JSON.parse(String(init.body))).toMatchObject({
          amount: "5000",
          from: "237670000000",
          external_reference: INPUT.orderId,
        });
        return json({ reference: "cp-ref-1", ussd_code: "*126#" });
      }),
    );
    const res = await campay.campay.initiate(INPUT);
    expect(res).toEqual({ providerRef: "cp-ref-1", status: "pending" });
    expect(urls[1]).toBe("https://demo.campay.net/api/collect/");
  });

  it("verifies a signed webhook and ignores pending ones", async () => {
    const { campay } = await load();
    const sig = campay.signHs256Jwt(
      {
        reference: "cp-ref-1",
        status: "SUCCESSFUL",
        external_reference: INPUT.orderId,
      },
      ENV.CAMPAY_WEBHOOK_KEY,
    );
    const url = new URL("https://carrera.test/api/webhooks/campay");
    url.searchParams.set("reference", "cp-ref-1");
    url.searchParams.set("status", "SUCCESSFUL");
    url.searchParams.set("signature", sig);
    const ev = await campay.campay.parseWebhook(new Request(url));
    expect(ev).toMatchObject({
      providerRef: "cp-ref-1",
      status: "succeeded",
      orderRef: INPUT.orderId,
    });

    const pending = campay.signHs256Jwt(
      { reference: "cp-ref-2", status: "PENDING" },
      ENV.CAMPAY_WEBHOOK_KEY,
    );
    const u2 = new URL("https://carrera.test/api/webhooks/campay");
    u2.searchParams.set("reference", "cp-ref-2");
    u2.searchParams.set("signature", pending);
    expect(await campay.campay.parseWebhook(new Request(u2))).toBeNull();
  });

  it("rejects a webhook signed with another key or for another reference", async () => {
    const { campay, provider } = await load();
    const forged = campay.signHs256Jwt(
      { reference: "cp-ref-1", status: "SUCCESSFUL" },
      "another-key-value",
    );
    const u = new URL("https://carrera.test/api/webhooks/campay");
    u.searchParams.set("reference", "cp-ref-1");
    u.searchParams.set("signature", forged);
    await expect(
      campay.campay.parseWebhook(new Request(u)),
    ).rejects.toBeInstanceOf(provider.InvalidSignatureError);

    const ok = campay.signHs256Jwt(
      { reference: "cp-ref-1", status: "SUCCESSFUL" },
      ENV.CAMPAY_WEBHOOK_KEY,
    );
    const u2 = new URL("https://carrera.test/api/webhooks/campay");
    u2.searchParams.set("reference", "cp-other");
    u2.searchParams.set("signature", ok);
    await expect(
      campay.campay.parseWebhook(new Request(u2)),
    ).rejects.toBeInstanceOf(provider.InvalidSignatureError);
  });

  it("maps statuses", async () => {
    const { campay } = await load();
    expect(campay.campayStatus("SUCCESSFUL")).toBe("succeeded");
    expect(campay.campayStatus("FAILED")).toBe("failed");
    expect(campay.campayStatus("PENDING")).toBe("pending");
  });
});

describe("mock sandbox provider", () => {
  it("encodes the outcome in the reference from the phone number", async () => {
    const { mock } = await load();
    const ok = await mock.initiate({ ...INPUT, phone: "+237670000001" });
    expect(await mock.verify(ok.providerRef)).toBe("succeeded");
    const bad = await mock.initiate({
      ...INPUT,
      phone: "+237670000000".slice(0, -2) + "00",
    });
    expect(await mock.verify(bad.providerRef)).toBe("failed");
    const wait = await mock.initiate({ ...INPUT, phone: "+237670000011" });
    expect(await mock.verify(wait.providerRef)).toBe("pending");
  });
  it("only accepts webhooks signed with the shared secret", async () => {
    const { mock, provider } = await load();
    const raw = JSON.stringify({
      eventId: "e1",
      providerRef: "mock_pending_x",
      status: "succeeded",
    });
    const good = new Request("https://carrera.test/api/webhooks/mock", {
      method: "POST",
      body: raw,
      headers: {
        "x-mock-signature": createHmac("sha256", ENV.MOCK_WEBHOOK_SECRET)
          .update(raw)
          .digest("hex"),
      },
    });
    expect(await mock.parseWebhook(good)).toMatchObject({
      eventId: "e1",
      status: "succeeded",
    });
    await expect(
      mock.parseWebhook(
        new Request("https://carrera.test/api/webhooks/mock", {
          method: "POST",
          body: raw,
          headers: { "x-mock-signature": "00" },
        }),
      ),
    ).rejects.toBeInstanceOf(provider.InvalidSignatureError);
  });
});
