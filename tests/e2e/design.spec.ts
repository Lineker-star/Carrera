import { expect, test } from "@playwright/test";

// Runs against `next dev` only; the page is a 404 in production builds.
test("design page showcases components in both themes", async ({ page }) => {
  await page.goto("/en/design");
  await expect(
    page.getByRole("heading", { name: "Carreraa design system" }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Light theme" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Dark theme" })).toBeVisible();
});
