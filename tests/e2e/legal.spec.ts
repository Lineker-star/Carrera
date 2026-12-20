import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const DOCS = ["terms", "privacy", "cookies", "employers", "community"];

test("legal pages render in both languages, are linked and accessible", async ({
  page,
}) => {
  await page.goto("/en");
  const footer = page.getByRole("contentinfo");
  for (const name of [
    "Terms of use",
    "Privacy policy",
    "Cookie policy",
    "Employer policy",
    "Community guidelines",
  ])
    await expect(footer.getByRole("link", { name })).toBeVisible();

  for (const doc of DOCS) {
    await page.goto(`/en/legal/${doc}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("note")).toContainText("legal review");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      ),
      doc,
    ).toEqual([]);
  }

  await page.goto("/fr/legal/terms");
  await expect(
    page.getByRole("heading", { name: "Conditions d'utilisation", level: 1 }),
  ).toBeVisible();

  const missing = await page.goto("/en/legal/unknown");
  expect(missing?.status()).toBe(404);
});

test("sign-in links to the terms and the sitemap lists the legal pages", async ({
  page,
  request,
}) => {
  await page.goto("/en/sign-in");
  await expect(
    page.getByRole("link", { name: "terms of use" }),
  ).toHaveAttribute("href", "/en/legal/terms");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/legal/privacy");
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Sitemap:");
});
