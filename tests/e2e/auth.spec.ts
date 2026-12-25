import { expect, test } from "@playwright/test";
import { ensureUser } from "./helpers";

// Staging test number configured in supabase/config.toml [auth.sms.test_otp].
const TEST_PHONE = "699000001";
const TEST_OTP = "123456";

test.describe("route guards", () => {
  test("protected routes redirect to sign-in with a next param", async ({
    page,
  }) => {
    await page.goto("/fr/settings");
    await expect(page).toHaveURL(/\/fr\/sign-in\?next=%2Fsettings/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("admin and org routes are guarded", async ({ page }) => {
    await page.goto("/en/admin/overview");
    await expect(page).toHaveURL(/\/en\/sign-in/);
    await page.goto("/en/org/acme/jobs");
    await expect(page).toHaveURL(/\/en\/sign-in/);
  });

  test("verify page without a pending code sends you back to sign-in", async ({
    page,
  }) => {
    await page.goto("/en/verify");
    await expect(page).toHaveURL(/\/en\/sign-in/);
  });

  test("invalid phone shows a validation error", async ({ page }) => {
    await page.goto("/en/sign-in");
    await page.getByRole("tab", { name: "Phone" }).click();
    await page.getByLabel("Phone number").fill("12");
    const send = page.getByRole("button", { name: "Send me a code" });
    await expect(send).toBeEnabled({ timeout: 30_000 });
    await send.click();
    await expect(
      page.getByText("Enter a valid MTN or Orange Cameroon number."),
    ).toBeVisible();
  });
});

test("phone OTP sign-in, settings edit, language switch and sign-out", async ({
  page,
}) => {
  test.slow();
  await ensureUser(TEST_PHONE, { onboarded: true });
  await page.goto("/en/sign-in");
  await page.getByRole("tab", { name: "Phone" }).click();
  await page.getByLabel("Phone number").fill(TEST_PHONE);
  const send = page.getByRole("button", { name: "Send me a code" });
  await expect(send).toBeEnabled({ timeout: 30_000 }); // waits for Turnstile token
  await send.click();

  await expect(page).toHaveURL(/\/en\/verify/);
  await expect(page.getByText(/6-digit code to/)).toBeVisible();
  await page.getByLabel("6-digit code").fill(TEST_OTP);
  await page.getByRole("button", { name: "Verify and continue" }).click();

  await expect(page).toHaveURL(/\/en\/dashboard/);
  await page.goto("/en/settings");
  await expect(
    page.getByRole("heading", { name: "Account settings", level: 1 }),
  ).toBeVisible();
  await expect(page.getByText("+237699000001")).toBeVisible();

  // signed-in users are bounced away from auth pages
  await page.goto("/en/sign-in");
  await expect(page).toHaveURL(/\/en\/dashboard/);

  // let React hydrate before typing so the form state owns the input value
  await page.waitForLoadState("networkidle");
  const headline = `Electrician ${Date.now()}`;
  await page.getByLabel("Headline").fill(headline);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Headline")).toHaveValue(headline);

  // switch language to French through the profile
  await page.locator("select#locale").selectOption("fr");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL(/\/fr\/settings/);
  await expect(
    page.getByRole("heading", { name: "Paramètres du compte", level: 1 }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(/\/fr$/);
  await page.goto("/fr/settings");
  await expect(page).toHaveURL(/\/fr\/sign-in/);
});

test("sign-in defaults to the email code form", async ({ page }) => {
  await page.goto("/en/sign-in");
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Email me a code" }),
  ).toBeVisible();
});
