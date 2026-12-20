import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { admin, ensureUser, phones, signIn } from "./helpers";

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
          `${label}: ${v.id} ${v.help} :: ${v.nodes
            .slice(0, 3)
            .map((n) => n.target.join(" "))
            .join(" | ")}`,
      ),
    )
    .toEqual([]);
}

test("hub: curated content, startup, co-founder, investor verification and introduction", async ({
  browser,
}, info) => {
  test.setTimeout(480_000);
  const p = phones(info);
  const db = admin();
  const tag = `${info.project.name}${Date.now() % 100000}`;
  const founder = await ensureUser(p.hubF, { onboarded: true });
  const investor = await ensureUser(p.hubI, { onboarded: true });
  await ensureUser(p.hubM, { onboarded: true, role: "admin" });
  for (const id of [founder.id, investor.id]) {
    await db.from("intros").delete().or(`from_user.eq.${id},to_user.eq.${id}`);
    await db.from("startups").delete().eq("owner_id", id);
    await db.from("cofounder_profiles").delete().eq("user_id", id);
    await db.from("investor_profiles").delete().eq("user_id", id);
  }
  await db.from("funding_opportunities").delete().like("organization", "E2E %");
  await db.from("hub_resources").delete().like("slug", "e2e-%");

  const mctx = await browser.newContext();
  const fctx = await browser.newContext();
  const ictx = await browser.newContext();
  try {
    const mp = await mctx.newPage();
    await signIn(mp, p.hubM);
    await expect(mp).toHaveURL(/\/en\/(dashboard|onboarding|settings)/, {
      timeout: 30_000,
    });
    const fp = await fctx.newPage();
    await signIn(fp, p.hubF);
    await expect(fp).toHaveURL(/\/en\/(dashboard|onboarding|settings)/, {
      timeout: 30_000,
    });
    const ip = await ictx.newPage();
    await signIn(ip, p.hubI);
    await expect(ip).toHaveURL(/\/en\/(dashboard|onboarding|settings)/, {
      timeout: 30_000,
    });

    // curator publishes a resource and a verified funding opportunity
    await mp.goto("/en/admin/hub");
    await mp.waitForLoadState("networkidle");
    await mp
      .getByLabel("Address (slug)")
      .fill(`e2e-guide-${tag.toLowerCase()}`);
    await mp.locator("#r-title-En").fill(`E2E Guide ${tag}`);
    await mp.locator("#r-sum-En").fill("English summary");
    await mp.locator("#r-body-En").fill("English body");
    await mp.locator("#r-title-Fr").fill(`Guide E2E ${tag}`);
    await mp.locator("#r-sum-Fr").fill("Résumé");
    await mp.locator("#r-body-Fr").fill("Contenu");
    await mp.getByRole("button", { name: "Save resource" }).click();
    await expect(mp.getByText(`E2E Guide ${tag}`)).toBeVisible({
      timeout: 20_000,
    });
    await mp.getByLabel("Organization").fill(`E2E Fund ${tag}`);
    await mp.locator("#f-title-En").fill(`E2E Grant ${tag}`);
    await mp.locator("#f-desc-En").fill("Grant for early startups");
    await mp.locator("#f-title-Fr").fill(`Subvention E2E ${tag}`);
    await mp.locator("#f-desc-Fr").fill("Subvention pour startups");
    await mp
      .getByLabel("Official link (https)")
      .fill("https://example.com/apply");
    await mp.getByRole("button", { name: "Save opportunity" }).click();
    await expect(mp.getByText(`E2E Grant ${tag}`)).toBeVisible({
      timeout: 20_000,
    });

    // founder reads them, then adds a startup and a co-founder profile
    await fp.goto("/en/hub");
    await expect(fp.getByText(`E2E Guide ${tag}`)).toBeVisible();
    await audit(fp, "/en/hub");
    await fp.goto("/en/hub/funding");
    await expect(fp.getByText(`E2E Grant ${tag}`)).toBeVisible();
    await audit(fp, "/en/hub/funding");
    await fp.goto("/en/hub/startups/mine");
    await fp.waitForLoadState("networkidle");
    await fp.getByLabel("Name").fill(`E2E Farm ${tag}`);
    await fp
      .getByLabel("One-line pitch")
      .fill("Fresh vegetables delivered daily");
    await fp.getByLabel("Funding").check();
    await fp.getByRole("button", { name: "Publish startup" }).click();
    await expect(
      fp.getByRole("heading", { name: `E2E Farm ${tag}` }),
    ).toBeVisible({ timeout: 20_000 });
    await fp.goto(
      `/en/hub/startups?q=${encodeURIComponent(`E2E Farm ${tag}`)}`,
    );
    await expect(fp.getByText(`E2E Farm ${tag}`)).toBeVisible();
    await audit(fp, "/en/hub/startups");
    await fp.goto("/en/hub/cofounders");
    await fp.waitForLoadState("networkidle");
    await fp.getByLabel("Headline").fill(`Builder ${tag}`);
    await fp.getByRole("button", { name: "Save profile" }).click();
    await expect
      .poll(
        async () =>
          (
            await db
              .from("cofounder_profiles")
              .select("headline")
              .eq("user_id", founder.id)
          ).data?.length,
        { timeout: 20_000 },
      )
      .toBe(1);

    // investor applies, curator verifies
    await ip.goto("/en/hub/investors");
    await ip.waitForLoadState("networkidle");
    await ip.getByLabel("Firm or fund").fill(`E2E Capital ${tag}`);
    await ip.getByRole("button", { name: "Submit application" }).click();
    await expect(ip.getByText("Your application is under review.")).toBeVisible(
      { timeout: 20_000 },
    );
    await mp.goto("/en/admin/hub");
    await mp.waitForLoadState("networkidle");
    await mp
      .locator("li", { hasText: `E2E Capital ${tag}` })
      .getByRole("button", { name: "Verify" })
      .click();
    await expect
      .poll(
        async () =>
          (
            await db
              .from("investor_profiles")
              .select("verification")
              .eq("user_id", investor.id)
              .single()
          ).data?.verification,
        { timeout: 20_000 },
      )
      .toBe("verified");

    // founder requests an introduction, investor accepts, messaging opens
    await fp.goto("/en/hub/investors");
    await fp.waitForLoadState("networkidle");
    const card = fp
      .getByRole("listitem")
      .filter({ hasText: `E2E Capital ${tag}` });
    await card.getByRole("button", { name: "Request an introduction" }).click();
    await card
      .getByLabel("Message", { exact: true })
      .fill("We would love to share our plan with you.");
    await card.getByRole("button", { name: "Send request" }).click();
    await expect(fp.getByText("Request sent").first()).toBeVisible({
      timeout: 20_000,
    });
    await ip.goto("/en/hub/intros");
    await ip.waitForLoadState("networkidle");
    await ip.getByRole("button", { name: "Accept" }).click();
    await expect(ip.getByRole("button", { name: "Message" })).toBeVisible({
      timeout: 20_000,
    });
    await audit(ip, "/en/hub/intros");
    await ip.getByRole("button", { name: "Message" }).click();
    await expect(ip).toHaveURL(/\/en\/messages\/[0-9a-f-]{36}/, {
      timeout: 20_000,
    });

    await fp.goto("/fr/hub");
    await expect(
      fp.getByRole("heading", { name: "Hub entrepreneur" }),
    ).toBeVisible();
  } finally {
    await mctx.close();
    await fctx.close();
    await ictx.close();
  }
});
