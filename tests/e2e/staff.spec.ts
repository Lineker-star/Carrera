import { expect, test } from "@playwright/test";

test("staff sign-in link is a 404 for any wrong token", async ({ page }) => {
  const res = await page.goto("/en/staff/" + "0".repeat(64));
  expect(res?.status()).toBe(404);
});

test("hero offers Android and iPhone install buttons", async ({ page }) => {
  await page.goto("/en");
  const hero = page.locator("section").first();
  await expect(
    hero.getByRole("button", { name: "Download for Android" }),
  ).toBeVisible();
  await expect(
    hero.getByRole("button", { name: "Download for iPhone" }),
  ).toBeVisible();
});

test("unknown company page is a 404", async ({ page }) => {
  const res = await page.goto("/en/company/does-not-exist-xyz");
  expect(res?.status()).toBe(404);
});

test("public open jobs board renders without signing in", async ({ page }) => {
  const res = await page.goto("/en/openings");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Open jobs");
});

test("verified employers directory renders", async ({ page }) => {
  const res = await page.goto("/en/companies");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Verified employers",
  );
});

test("salary insights page renders", async ({ page }) => {
  const res = await page.goto("/en/salaries");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Salary insights",
  );
});
