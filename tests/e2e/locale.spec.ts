import { expect, test } from "@playwright/test";

test.describe("French browser", () => {
  test.use({ locale: "fr-CM" });

  test("root redirects to /fr and renders the French slogan", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/fr$/);
    await expect(page.getByRole("heading", { name: "Carrera" })).toBeVisible();
    await expect(
      page.getByText("Apprendre. Prouver. Travailler. Grandir."),
    ).toBeVisible();
  });
});

test.describe("English browser", () => {
  test.use({ locale: "en-US" });

  test("root redirects to /en (Accept-Language detection)", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.getByText("Learn. Prove. Work. Grow.")).toBeVisible();
  });
});

test("explicit /fr path renders French regardless of browser language", async ({
  page,
}) => {
  await page.goto("/fr");
  await expect(
    page.getByText("Apprendre. Prouver. Travailler. Grandir."),
  ).toBeVisible();
});
