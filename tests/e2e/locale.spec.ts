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
