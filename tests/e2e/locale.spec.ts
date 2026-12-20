import { expect, test } from "@playwright/test";

test.describe("French browser", () => {
  test.use({ locale: "fr-CM" });

  test("root redirects to /fr", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/fr$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  });
});

test.describe("English browser", () => {
  test.use({ locale: "en-US" });

  test("root redirects to /en (Accept-Language detection)", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test("explicit /fr path renders French regardless of browser language", async ({
  page,
}) => {
  await page.goto("/fr");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Apprenez",
  );
});

test("beta locales render: Arabic is RTL, Portuguese falls back to English for missing strings", async ({
  page,
}) => {
  await page.goto("/ar");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("تعلّم");
  await page.goto("/pt");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Aprenda",
  );
  // not translated yet → English text instead of a missing-message error
  await expect(page.getByRole("heading", { name: /One loop/ })).toBeVisible();
});
