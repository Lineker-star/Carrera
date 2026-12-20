import { expect, test } from "@playwright/test";
import { admin, ensureUser, phones, signIn } from "./helpers";

test("notifications: live bell, preferences and the delivery worker", async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  const p = phones(info);
  const db = admin();
  const user = await ensureUser(p.notifUser, { onboarded: true });
  await db.from("notifications").delete().eq("user_id", user.id);
  await db.from("notification_preferences").delete().eq("user_id", user.id);

  await signIn(page, p.notifUser);
  await expect(page).toHaveURL(/\/en\/(dashboard|onboarding|settings)/, {
    timeout: 30_000,
  });

  // preferences persist
  await page.goto("/en/settings/notifications");
  await page.waitForLoadState("networkidle");
  const email = page.getByLabel("Payments — Email");
  await expect(email).toBeChecked();
  await email.uncheck();
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText("Preferences saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Payments — Email")).not.toBeChecked();
  await expect(page.getByLabel("Applications — Email")).toBeChecked();

  // a notification arrives live: toast + bell count, no reload
  await page.goto("/en/dashboard");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(4000); // let the Realtime channel subscribe
  const { error } = await db.rpc("notify_user", {
    p_user: user.id,
    p_kind: "application.status",
    p_title: { en: "E2E live ping", fr: "E2E ping en direct" },
    p_body: { en: "Body", fr: "Corps" },
    p_link: "/notifications",
    p_data: {},
  });
  expect(error).toBeNull();
  await expect(page.getByText("E2E live ping").first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    page.getByRole("link", { name: /Notifications, 1 unread/ }),
  ).toBeVisible({ timeout: 20_000 });

  // a payments notification honours the switched-off email channel
  await db.rpc("notify_user", {
    p_user: user.id,
    p_kind: "payment.failed",
    p_title: { en: "Pay", fr: "Pay" },
    p_body: { en: "", fr: "" },
    p_link: "/orders",
    p_data: {},
  });
  const { data: before } = await db
    .from("notifications")
    .select("kind, email_state")
    .eq("user_id", user.id)
    .order("created_at");
  expect(before!.find((n) => n.kind === "payment.failed")!.email_state).toBe(
    "skipped",
  );
  expect(
    before!.find((n) => n.kind === "application.status")!.email_state,
  ).toBe("pending");

  // the worker needs the secret, then settles delivery state (no provider keys in e2e: skipped)
  expect((await page.request.get("/api/cron/notifications")).status()).toBe(
    401,
  );
  const run = await page.request.get("/api/cron/notifications", {
    headers: { authorization: "Bearer e2e-cron-secret-0123456789" },
  });
  expect(run.status()).toBe(200);
  expect((await run.json()).claimed).toBeGreaterThanOrEqual(1);
  const { data: after } = await db
    .from("notifications")
    .select("email_state, push_state")
    .eq("user_id", user.id)
    .eq("kind", "application.status")
    .single();
  expect(after).toEqual({ email_state: "skipped", push_state: "skipped" });
});
