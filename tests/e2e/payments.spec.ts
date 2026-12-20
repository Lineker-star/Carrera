import { createHmac, randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";
import {
  admin,
  deleteOrgsOwnedBy,
  ensureUser,
  phones,
  signIn,
} from "./helpers";

test.describe.configure({ mode: "serial" });

const SECRET = "e2e-mock-webhook-secret-0123456789";
// Mock sandbox outcome follows the last two digits: 01 succeeds, 11 waits for a webhook, 00 fails.
const MTN_OK = "677123401";
const MTN_WAIT = "677123411";
const MTN_FAIL = "677123400";
const ORANGE = "699123401";

function webhook(request: APIRequestContext, body: object, secret = SECRET) {
  const raw = JSON.stringify(body);
  return request.post("/api/webhooks/mock", {
    data: raw,
    headers: {
      "content-type": "application/json",
      "x-mock-signature": createHmac("sha256", secret)
        .update(raw)
        .digest("hex"),
    },
  });
}

test("payments: checkout, webhooks, failure paths, reconciliation, job credits, earnings and payouts", async ({
  browser,
}, info) => {
  test.setTimeout(600_000);
  const p = phones(info);
  const db = admin();
  const suffix = info.project.name;

  // ---------------------------------------------------------------- fixtures
  await deleteOrgsOwnedBy(p.payBuyer);
  const buyer = await ensureUser(p.payBuyer, { onboarded: true });
  const instructor = await ensureUser(p.payInstructor, { onboarded: true });
  await ensureUser(p.payFinance, {
    onboarded: true,
    role: "finance",
  });

  // clean residue from earlier runs (ledger rows are restricted, so remove them first)
  const { data: oldOrders } = await db
    .from("orders")
    .select("id")
    .eq("user_id", buyer.id);
  const { data: oldPayouts } = await db
    .from("payouts")
    .select("id")
    .eq("instructor_id", instructor.id);
  const orderIds = (oldOrders ?? []).map((o) => o.id);
  const payoutIds = (oldPayouts ?? []).map((o) => o.id);
  if (payoutIds.length)
    await db.from("ledger_entries").delete().in("payout_id", payoutIds);
  if (orderIds.length)
    await db.from("ledger_entries").delete().in("order_id", orderIds);
  await db
    .from("ledger_entries")
    .delete()
    .eq("account", `instructor:${instructor.id}`);
  await db.from("payouts").delete().eq("instructor_id", instructor.id);
  await db.from("orders").delete().eq("user_id", buyer.id);
  await db.from("subscriptions").delete().eq("user_id", buyer.id);
  await db.from("enrollments").delete().eq("user_id", buyer.id);
  await db.from("courses").delete().eq("instructor_id", instructor.id);

  await db
    .from("feature_flags")
    .update({ enabled: true })
    .eq("key", "payments_live");

  const slug = `e2e-paid-${suffix}`;
  const { data: course, error: cErr } = await db
    .from("courses")
    .insert({
      instructor_id: instructor.id,
      instructor_name: "E2E Instructor",
      slug,
      title: `E2E Paid Course ${suffix}`,
      description:
        "A paid course used by the payments end-to-end test, long enough to look real.",
      language: "en",
      status: "published",
      published_at: new Date().toISOString(),
      price_minor: 10000,
    })
    .select("id")
    .single();
  if (cErr) throw cErr;

  const { data: org } = await db
    .from("organizations")
    .insert({
      type: "company",
      name: `E2E Pay Co ${suffix}`,
      slug: `e2e-pay-${suffix}`,
      city: "Douala",
      verification: "verified",
      verified_at: new Date().toISOString(),
      created_by: buyer.id,
    })
    .select("id")
    .single();
  await db
    .from("organization_members")
    .insert({ org_id: org!.id, user_id: buyer.id, role: "owner" });

  const productId = async (code: string) =>
    (await db.from("products").select("id").eq("code", code).single()).data!
      .id as string;

  // ------------------------------------------------------------ buyer: course
  const bctx = await browser.newContext();
  const bp = await bctx.newPage();
  await signIn(bp, p.payBuyer);
  await expect(bp).toHaveURL(/\/en\/(dashboard|onboarding|settings)/, {
    timeout: 30_000,
  });

  await bp.goto(`/en/courses/${slug}`);
  await bp.getByRole("link", { name: /^Buy for/ }).click();
  await expect(bp).toHaveURL(/\/en\/checkout\//);

  // operator validation: an Orange number cannot pay with MTN
  await bp.getByLabel("Mobile money number").fill(ORANGE);
  await bp.getByLabel("Mobile money number").blur();
  await expect(bp.locator("#pay-phone-help")).toContainText(/not an MTN/i);
  await bp.getByLabel("Mobile money number").fill(MTN_OK);
  await bp.getByRole("button", { name: /^Pay / }).click();
  await expect(bp).toHaveURL(/\/en\/orders\//, { timeout: 30_000 });
  await expect(
    bp.getByRole("heading", { name: "Payment received" }),
  ).toBeVisible({ timeout: 45_000 });

  const { data: enrolled } = await db
    .from("enrollments")
    .select("source")
    .eq("user_id", buyer.id)
    .eq("course_id", course!.id);
  expect(enrolled?.map((e) => e.source)).toEqual(["purchase"]);

  const orderUrl = bp.url();
  const orderId = orderUrl.split("/").pop()!;
  const { data: paid } = await db
    .from("orders")
    .select("status, amount_minor, fee_minor, receipt_no, provider")
    .eq("id", orderId)
    .single();
  expect(paid).toMatchObject({
    status: "succeeded",
    amount_minor: 10000,
    fee_minor: 200,
    provider: "mock",
  });
  expect(paid!.receipt_no).toMatch(/^CAR-\d{4}-\d{6}$/);

  const receipt = await bp.request.get(`/api/receipts/${orderId}?lang=en`);
  expect(receipt.status()).toBe(200);
  expect(receipt.headers()["content-type"]).toContain("application/pdf");
  expect((await receipt.body()).subarray(0, 4).toString()).toBe("%PDF");

  // the ledger for this order balances and the instructor gets 70%
  const { data: entries } = await db
    .from("ledger_entries")
    .select("account, direction, amount_minor")
    .eq("order_id", orderId);
  const sum = (d: string) =>
    entries!
      .filter((e) => e.direction === d)
      .reduce((n, e) => n + Number(e.amount_minor), 0);
  expect(sum("debit")).toBe(10000);
  expect(sum("credit")).toBe(10000);
  expect(
    entries!.find((e) => e.account === `instructor:${instructor.id}`)
      ?.amount_minor,
  ).toBe(7000);

  // a paid course cannot be bought twice
  await bp.goto(`/en/checkout/${await productId(`course:${course!.id}`)}`);
  await expect(bp).toHaveURL(new RegExp(`/en/learn/${slug}`));

  // ------------------------------------------------- pending, webhooks, duplicates
  const plusId = await productId("plus_monthly");
  await bp.goto(`/en/checkout/${plusId}`);
  await bp.getByLabel("Mobile money number").fill(MTN_WAIT);
  await bp.getByRole("button", { name: /^Pay / }).click();
  await expect(bp).toHaveURL(/\/en\/orders\//, { timeout: 30_000 });
  await expect(
    bp.getByRole("heading", { name: "Waiting for your confirmation" }),
  ).toBeVisible();
  const plusOrderId = bp.url().split("/").pop()!;
  const { data: plusOrder } = await db
    .from("orders")
    .select("provider_ref, status")
    .eq("id", plusOrderId)
    .single();
  expect(plusOrder!.status).toBe("pending");

  const forged = await webhook(
    bp.request,
    {
      eventId: "forged",
      providerRef: plusOrder!.provider_ref,
      status: "succeeded",
    },
    "not-the-secret-not-the-secret-0",
  );
  expect(forged.status()).toBe(401);
  expect(
    (await db.from("orders").select("status").eq("id", plusOrderId).single())
      .data!.status,
  ).toBe("pending");

  const event = {
    eventId: `evt-${randomUUID()}`,
    providerRef: plusOrder!.provider_ref,
    status: "succeeded",
  };
  const first = await webhook(bp.request, event);
  expect(first.status()).toBe(200);
  expect(await first.json()).toMatchObject({ ok: true });
  const { data: sub1 } = await db
    .from("subscriptions")
    .select("current_period_end")
    .eq("user_id", buyer.id)
    .single();
  const second = await webhook(bp.request, event);
  expect(second.status()).toBe(200);
  expect(await second.json()).toMatchObject({ duplicate: true });
  const { data: sub2 } = await db
    .from("subscriptions")
    .select("current_period_end")
    .eq("user_id", buyer.id)
    .single();
  expect(sub2!.current_period_end).toBe(sub1!.current_period_end);
  const { data: plusLedger } = await db
    .from("ledger_entries")
    .select("id")
    .eq("order_id", plusOrderId);
  expect(plusLedger).toHaveLength(3);
  const { data: evRows } = await db
    .from("payment_events")
    .select("id, processed_at")
    .eq("event_id", event.eventId);
  expect(evRows).toHaveLength(1);
  expect(evRows![0]!.processed_at).not.toBeNull();
  await expect(
    bp.getByRole("heading", { name: "Payment received" }),
  ).toBeVisible({ timeout: 30_000 });

  // Plus raises the AI quota
  const { data: quota } = await db.rpc("ai_daily_limit", { p_user: buyer.id });
  expect(quota).toBe(300);

  // ------------------------------------------------------ cancelled and failed
  await bp.goto(`/en/checkout/${plusId}`);
  await bp.getByLabel("Mobile money number").fill(MTN_WAIT);
  await bp.getByRole("button", { name: /^Pay / }).click();
  await expect(bp).toHaveURL(/\/en\/orders\//, { timeout: 30_000 });
  await bp.getByRole("button", { name: "Cancel payment" }).click();
  await expect(
    bp.getByRole("heading", { name: "Payment cancelled" }),
  ).toBeVisible({ timeout: 20_000 });

  await bp.goto(`/en/checkout/${plusId}`);
  await bp.getByLabel("Mobile money number").fill(MTN_FAIL);
  await bp.getByRole("button", { name: /^Pay / }).click();
  await expect(bp).toHaveURL(/\/en\/orders\//, { timeout: 30_000 });
  await expect(
    bp.getByRole("heading", { name: "Payment not completed" }),
  ).toBeVisible({ timeout: 30_000 });

  // ----------------------------------------------------------- reconciliation
  const lost = randomUUID();
  const { error: lostErr } = await db.from("orders").insert({
    id: lost,
    user_id: buyer.id,
    product_id: plusId,
    amount_minor: 2000,
    currency: "XAF",
    status: "pending",
    provider: "mock",
    channel: "mtn_momo",
    provider_ref: `mock_succeeded_${lost}`,
    idempotency_key: `lost-${lost}`.slice(0, 40),
    created_at: new Date(Date.now() - 20 * 60_000).toISOString(),
  });
  if (lostErr) throw lostErr;
  const denied = await bp.request.get("/api/cron/payments");
  expect(denied.status()).toBe(401);
  const run = await bp.request.get("/api/cron/payments", {
    headers: { authorization: "Bearer e2e-cron-secret-0123456789" },
  });
  expect(run.status()).toBe(200);
  expect((await run.json()).settled).toBeGreaterThanOrEqual(1);
  expect(
    (await db.from("orders").select("status").eq("id", lost).single()).data!
      .status,
  ).toBe("succeeded");

  // ------------------------------------------------------------- job credits
  await bp.goto(`/en/org/e2e-pay-${suffix}/billing`);
  await expect(bp.getByTestId("job-credits")).toHaveText("0");
  await bp.getByRole("link", { name: "Buy" }).first().click();
  await expect(bp).toHaveURL(/\/en\/checkout\/.*org=/);
  await bp.getByLabel("Mobile money number").fill("677123402");
  await bp.getByRole("button", { name: /^Pay / }).click();
  await expect(
    bp.getByRole("heading", { name: "Payment received" }),
  ).toBeVisible({ timeout: 45_000 });
  await bp.goto(`/en/org/e2e-pay-${suffix}/billing`);
  await expect(bp.getByTestId("job-credits")).toHaveText("5");
  await bctx.close();

  // ------------------------------------------------- instructor requests payout
  const ictx = await browser.newContext();
  const ip = await ictx.newPage();
  await signIn(ip, p.payInstructor);
  await expect(ip).toHaveURL(/\/en\/(dashboard|onboarding|settings)/, {
    timeout: 30_000,
  });
  await ip.goto("/en/studio/earnings");
  await expect(ip.getByText("7,000").first()).toBeVisible();
  await ip.getByLabel("Amount (XAF)").fill("5000");
  await ip.getByLabel("Mobile money number").fill(MTN_OK);
  await ip.getByRole("button", { name: "Request payout" }).click();
  await expect(ip.getByText(/· Requested/)).toBeVisible({
    timeout: 20_000,
  });
  await ictx.close();

  // ------------------------------------------------------ finance decides it
  const fctx = await browser.newContext();
  const fp = await fctx.newPage();
  await signIn(fp, p.payFinance);
  await expect(fp).toHaveURL(/\/en\/(dashboard|onboarding|settings)/, {
    timeout: 30_000,
  });
  await fp.goto("/en/admin/payouts");
  const row = fp.getByTestId("payout-row").first();
  await expect(row).toContainText("5,000");
  await row.getByRole("button", { name: "Approve" }).click();
  await expect(row.getByText("Approved", { exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await row.getByPlaceholder("Transaction reference").fill("MOMO-E2E-001");
  await row.getByRole("button", { name: "Mark as paid" }).click();
  await expect(row.getByText("Paid", { exact: true })).toBeVisible({
    timeout: 20_000,
  });

  await fp.goto("/en/admin/payments");
  await expect(fp.getByTestId("ledger-status")).toContainText(
    "Ledger balanced",
  );
  await fctx.close();

  const { data: earn } = await db.rpc("instructor_earnings", {
    p_user: instructor.id,
  });
  expect(earn).toMatchObject({
    lifetime: 7000,
    paid_out: 5000,
    available: 2000,
  });

  // tidy up what the next run would trip over (payments_live stays on in staging: the mock
  // provider is refused in production and real providers are not configured)
  await deleteOrgsOwnedBy(p.payBuyer);
  await db.from("courses").delete().eq("id", course!.id);
});
