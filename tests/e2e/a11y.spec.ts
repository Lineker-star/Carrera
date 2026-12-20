import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ensureUser, phones, signIn } from "./helpers";

async function audit(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const bad = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect
    .soft(
      bad.map(
        (v) =>
          `${label}: ${v.id} (${v.nodes.length}) ${v.help} :: ${v.nodes
            .slice(0, 3)
            .map((n) => n.target.join(" "))
            .join(" | ")}`,
      ),
    )
    .toEqual([]);
}

test.describe("accessibility (axe, WCAG 2.2 AA): public pages", () => {
  for (const path of [
    "/en",
    "/fr",
    "/en/sign-in",
    "/fr/sign-in",
    "/en/courses",
    "/en/offline",
  ]) {
    test(`no serious violations on ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("domcontentloaded");
      await audit(page, path);
    });
  }

  test("dark theme home page", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/en");
    await audit(page, "/en (dark)");
  });
});

test("accessibility: signed-in pages", async ({ page }, info) => {
  test.setTimeout(240_000);
  const p = phones(info);
  await ensureUser(p.notifUser, { onboarded: true });
  await signIn(page, p.notifUser);
  await expect(page).toHaveURL(/\/en\/(dashboard|onboarding|settings)/, {
    timeout: 30_000,
  });
  for (const path of [
    "/en/dashboard",
    "/en/settings",
    "/en/settings/notifications",
    "/en/jobs",
    "/en/messages",
    "/en/notifications",
    "/en/passport",
  ]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await audit(page, path);
  }
});
