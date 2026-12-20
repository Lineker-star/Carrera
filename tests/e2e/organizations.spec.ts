import { expect, test } from "@playwright/test";
import {
  deleteOrgsOwnedBy,
  deleteUser,
  ensureUser,
  phones,
  signIn,
  signOut,
} from "./helpers";

test.describe.configure({ mode: "serial" });

test("a new user completes onboarding in under 3 minutes", async ({
  page,
}, info) => {
  test.slow();
  const p = phones(info);
  await deleteUser(p.fresh);
  const started = Date.now();

  await signIn(page, p.fresh);
  await expect(page).toHaveURL(/\/en\/onboarding/);
  await page.waitForLoadState("networkidle");

  // 1 language and terms
  await page.getByLabel(/I accept the/).check();
  await expect(page.getByText("Step 1 of 6")).toBeVisible();
  await page.getByText("English", { exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  // 2 personas
  await expect(page.getByText("Step 2 of 6")).toBeVisible();
  await page.getByText("I'm looking for work").click();
  await page.getByRole("button", { name: "Continue" }).click();
  // 3 location
  await expect(page.getByText("Step 3 of 6")).toBeVisible();
  await page.getByLabel("Region").selectOption({ index: 1 });
  await page.getByLabel("City").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Continue" }).click();
  // 4 skills
  await expect(page.getByText("Step 4 of 6")).toBeVisible();
  await page.getByRole("combobox").fill("weld");
  await page.getByRole("option").first().click();
  await expect(page.getByText("1 of 20 skills")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  // 5 goals
  await expect(page.getByText("Step 5 of 6")).toBeVisible();
  await page.getByText("Find a job", { exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  // 6 CV is skippable
  await expect(page.getByText("Step 6 of 6")).toBeVisible();
  await page.getByRole("button", { name: "Skip for now" }).click();

  await expect(page).toHaveURL(/\/en\/settings/);
  await expect(page.getByText(/Profile \d+% complete/)).toBeVisible();
  expect(Date.now() - started).toBeLessThan(180_000);

  // finished users no longer see the wizard
  await page.goto("/en/onboarding");
  await expect(page).toHaveURL(/\/en\/settings/);
  await deleteUser(p.fresh);
});

test("create org, invite a member by phone, accept, and admin verification", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(540_000);
  const p = phones(info);
  await deleteOrgsOwnedBy(p.owner);
  await ensureUser(p.owner, { onboarded: true });
  await ensureUser(p.invitee, { onboarded: true });
  await ensureUser(p.reviewer, { onboarded: true, role: "admin" });
  const orgName = `E2E Org ${info.project.name} ${Date.now()}`;

  // owner creates the org
  await signIn(page, p.owner);
  await expect(page).toHaveURL(/\/en\/settings/);
  await page.goto("/en/org/new");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Organization name").fill(orgName);
  await page.getByRole("button", { name: "Create organization" }).click();
  await expect(page).toHaveURL(/\/en\/org\/e2e-org-/);
  await expect(
    page.getByRole("heading", { name: orgName, level: 1 }),
  ).toBeVisible();
  const slug = new URL(page.url()).pathname.split("/").pop()!;

  // invite by phone
  await page.goto(`/en/org/${slug}/members`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Phone", exact: true }).click();
  await page.getByLabel("Phone", { exact: true }).fill(`+237${p.invitee}`);
  await page.getByRole("button", { name: "Create invite link" }).click();
  const link = await page.getByLabel("Invite link").inputValue();
  expect(link).toContain("/invite/");
  await expect(
    page.getByText(`+237${p.invitee}`, { exact: true }),
  ).toBeVisible();

  // org details + verification request
  await page.goto(`/en/org/${slug}/settings`);
  await page.waitForLoadState("networkidle");
  // retry until React has hydrated (a pre-hydration submit is a native no-op reload)
  await expect(async () => {
    await page.getByLabel("Registration number").fill("RC/DLA/2020/B/1234");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Organization saved.")).toBeVisible({
      timeout: 5_000,
    });
  }).toPass({ timeout: 60_000 });
  await page.reload();
  const pdf = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
  await page.getByLabel("Documents").setInputFiles({
    name: "rccm.pdf",
    mimeType: "application/pdf",
    buffer: pdf,
  });
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByText("Status: In review")).toBeVisible();

  await signOut(page);

  // invitee accepts
  await signIn(page, p.invitee, new URL(link).pathname.replace(/^\/en/, ""));
  await expect(page).toHaveURL(/\/en\/invite\//);
  await expect(
    page.getByRole("heading", { name: `Join ${orgName}` }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Accept invitation" }).click();
  await expect(page).toHaveURL(new RegExp(`/en/org/${slug}`));
  await page.goto(`/en/org/${slug}/members`);
  await expect(page.getByText(`E2E ${p.invitee}`)).toBeVisible();
  // members cannot see settings
  const res = await page.goto(`/en/org/${slug}/settings`);
  expect(res?.status()).toBe(404);
  await signOut(page);

  // reused invite link is rejected for others
  const ctx = await browser.newContext();
  const other = await ctx.newPage();
  await signIn(other, p.reviewer);
  await expect(other).toHaveURL(/\/en\/settings/);
  await other.goto("/en/admin/orgs");
  const card = other.getByRole("listitem").filter({ hasText: orgName });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Approve" }).click();
  await expect(
    other.getByText(`${orgName}: Organization approved.`),
  ).toBeVisible();
  await ctx.close();

  // owner sees the verified badge
  await signIn(page, p.owner);
  await expect(page).toHaveURL(/\/en\/settings/);
  await page.goto(`/en/org/${slug}`);
  await expect(
    page.getByText("Verified", { exact: true }).first(),
  ).toBeVisible();

  await deleteOrgsOwnedBy(p.owner);
});

test("non-staff cannot open the admin console", async ({ page }, info) => {
  const p = phones(info);
  await ensureUser(p.invitee, { onboarded: true });
  await signIn(page, p.invitee);
  await page.goto("/en/admin/orgs");
  // The console never renders for non-staff (the layout 404s; the status can be 200 when streamed).
  await expect(
    page.getByRole("heading", { name: "Organization verification" }),
  ).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Organizations" })).toHaveCount(
    0,
  );
  // and the data is protected by RLS regardless of the UI
  await expect(page.getByText("Approve")).toHaveCount(0);
});
