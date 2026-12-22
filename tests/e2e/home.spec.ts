import { expect, test } from "@playwright/test";

const cases = [
  {
    locale: "fr",
    h1: /Apprenez\. Prouvez\. Travaillez\. Grandissez\./,
    pillar: "Prouver",
    faq: "Carreraa est-il gratuit ?",
  },
  {
    locale: "en",
    h1: /Learn it\. Prove it\. Get the work\. Grow\./,
    pillar: "Prove",
    faq: "Is Carreraa free?",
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
      const nav = page
        .getByRole("navigation", { name: /Langue|Language/ })
        .first();
      // phones get a compact menu instead of the four pills
      const compact = nav.locator("summary");
      if (await compact.isVisible()) await compact.click();
      await nav
        .getByRole("link", {
          name: new RegExp(
            `^${other}$|\\(${other === "fr" ? "Français" : "English"}\\)`,
            "i",
          ),
        })
        .or(
          nav.getByRole("link", {
            name: other === "fr" ? "Français" : "English",
          }),
        )
        .first()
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
  expect(json.name).toBe("Carreraa");
  expect(json.icons.length).toBeGreaterThanOrEqual(3);
});

test("landing page offers Android and iPhone install with steps", async ({
  page,
}) => {
  await page.goto("/en");
  const app = page.locator("#app");
  await expect(
    app.getByRole("heading", { name: "Carreraa in your pocket" }),
  ).toBeVisible();
  await app.getByRole("button", { name: "Download for iPhone" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Add to Home Screen")).toBeVisible();
  await page.keyboard.press("Escape");
  await app.getByRole("button", { name: "Download for Android" }).click();
  await expect(page.getByRole("dialog").getByText(/Install app/)).toBeVisible();
});

test("assetlinks endpoint is valid JSON", async ({ request }) => {
  const res = await request.get("/.well-known/assetlinks.json");
  expect(res.status()).toBe(200);
  expect(Array.isArray(await res.json())).toBe(true);
});
