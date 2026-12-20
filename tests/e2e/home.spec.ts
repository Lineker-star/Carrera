import { expect, test } from "@playwright/test";

const cases = [
  {
    locale: "fr",
    h1: /Apprenez\. Prouvez\. Travaillez\. Grandissez\./,
    pillar: "Prouver",
    faq: "Carrera est-il gratuit ?",
  },
  {
    locale: "en",
    h1: /Learn it\. Prove it\. Get the work\. Grow\./,
    pillar: "Prove",
    faq: "Is Carrera free?",
  },
] as const;

for (const c of cases) {
  test.describe(`home (${c.locale})`, () => {
    test("renders hero, pillars, how-it-works and FAQ", async ({ page }) => {
      await page.goto(`/${c.locale}`);
      await expect(page.locator("html")).toHaveAttribute("lang", c.locale);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(c.h1);
      await expect(
        page.getByRole("heading", { name: c.pillar, level: 3 }),
      ).toBeVisible();
      await expect(page.locator("#how")).toBeAttached();
      await page.getByText(c.faq).click();
      await expect(page.locator("details[open]")).toHaveCount(1);
    });

    test("has no horizontal overflow", async ({ page }) => {
      await page.goto(`/${c.locale}`);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });

    test("switches language and theme", async ({ page }) => {
      await page.goto(`/${c.locale}`);
      const other = c.locale === "fr" ? "en" : "fr";
      await page
        .getByRole("navigation", { name: /Langue|Language/ })
        .first()
        .getByRole("link", { name: other, exact: true })
        .click();
      await expect(page).toHaveURL(new RegExp(`/${other}$`));

      await page
        .getByRole("button", { name: /Changer de thème|Switch theme/ })
        .click();
      await expect(page.locator("html")).toHaveClass(/dark|light/);
    });
  });
}

test("manifest is served with icons", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.ok()).toBe(true);
  const json = await res.json();
  expect(json.name).toBe("Carrera");
  expect(json.icons.length).toBeGreaterThanOrEqual(3);
});
