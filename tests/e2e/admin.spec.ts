import { expect, test } from "@playwright/test";
import { admin, ensureUser, phones, signIn } from "./helpers";

test("admin console: KPIs, suspend and reinstate, flags, banner, FAQ and audit", async ({
  browser,
}, info) => {
  test.setTimeout(300_000);
  const p = phones(info);
  const db = admin();
  const adm = await ensureUser(p.admAdmin, { onboarded: true, role: "admin" });
  const target = await ensureUser(p.admTarget, { onboarded: true });
  const flag = `e2e_flag_${info.project.name}`;
  await db.from("profiles").update({ suspended_at: null }).eq("id", target.id);
  await db.auth.admin.updateUserById(target.id, { ban_duration: "none" });
  await db.from("feature_flags").delete().eq("key", flag);
  await db.from("site_banners").delete().like("message->>en", "E2E banner%");
  await db.from("faqs").delete().like("question->>en", "E2E question%");

  const ctx = await browser.newContext();
  try {
    const page = await ctx.newPage();
    await signIn(page, p.admAdmin);
    await expect(page).toHaveURL(/\/en\/(dashboard|onboarding|settings)/, {
      timeout: 30_000,
    });

    // KPIs
    await page.goto("/en/admin");
    await expect(
      page.getByRole("heading", { name: "Overview", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText("Open reports")).toBeVisible();

    // user search + suspend: the user is treated as signed out
    await page.goto(
      "/en/admin/users?q=" + target.id.slice(0, 0) + "E2E " + p.admTarget,
    );
    await expect(page.getByText(`E2E ${p.admTarget}`).first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Reason for suspension").fill("e2e abuse check");
    await page.getByRole("button", { name: "Suspend" }).click();
    await expect(page.getByText("Suspended", { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect
      .poll(async () => {
        const { data } = await db
          .from("profiles")
          .select("suspended_at")
          .eq("id", target.id)
          .single();
        return data?.suspended_at != null;
      })
      .toBe(true);

    // a suspended user's session is refused
    const tctx = await browser.newContext();
    const tp = await tctx.newPage();
    // sign-in is blocked at the auth layer
    await tp.goto("/en/sign-in");
    await tp.getByRole("tab", { name: "Phone" }).click();
    await tp.getByLabel("Phone number").fill(p.admTarget);
    await tp.getByRole("button", { name: "Send me a code" }).click();
    await tp.waitForTimeout(3000);
    await tp
      .getByLabel("6-digit code")
      .fill("123456")
      .catch(() => undefined);
    await tp
      .getByRole("button", { name: "Verify and continue" })
      .click()
      .catch(() => undefined);
    await tp.waitForTimeout(3000);
    await expect(tp).not.toHaveURL(/\/en\/(dashboard|settings)/);
    await tctx.close();

    // reinstate
    await page.reload();
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Reinstate" }).click();
    await expect
      .poll(async () => {
        const { data } = await db
          .from("profiles")
          .select("suspended_at")
          .eq("id", target.id)
          .single();
        return data?.suspended_at == null;
      })
      .toBe(true);

    // feature flag
    await page.goto("/en/admin/flags");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("New flag key").fill(flag);
    await page.getByRole("button", { name: "Create (off)" }).click();
    const toggle = page.getByRole("switch", { name: flag });
    await expect(toggle).toBeVisible({ timeout: 15_000 });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true", {
      timeout: 15_000,
    });

    // banner + FAQ appear on the public site
    await page.goto("/en/admin/content");
    await page.waitForLoadState("networkidle");
    const banner = page.locator("form").filter({ hasText: "Add banner" });
    await banner.getByLabel("Message (English)").fill("E2E banner hello");
    await banner.getByLabel("Message (French)").fill("E2E banniere bonjour");
    await banner.getByRole("button", { name: "Add banner" }).click();
    const faq = page.locator("form").filter({ hasText: "Add question" });
    await faq.getByLabel("Question (English)").fill("E2E question en?");
    await faq.getByLabel("Question (French)").fill("E2E question fr ?");
    await faq.getByLabel("Answer (English)").fill("E2E answer en");
    await faq.getByLabel("Answer (French)").fill("E2E reponse fr");
    await faq.getByRole("button", { name: "Add question" }).click();
    await expect
      .poll(async () => {
        const { data } = await db
          .from("faqs")
          .select("id")
          .like("question->>en", "E2E question%");
        return (data ?? []).length;
      })
      .toBe(1);
    const pub = await browser.newContext();
    const pp = await pub.newPage();
    await pp.goto("/en");
    await expect(pp.getByText("E2E banner hello")).toBeVisible();
    await expect(pp.getByText("E2E question en?")).toBeVisible();
    await pp.goto("/fr");
    await expect(pp.getByText("E2E banniere bonjour")).toBeVisible();
    await pub.close();

    // audit log recorded the changes
    await page.goto("/en/admin/audit?action=user.");
    await expect(page.getByText("user.suspended").first()).toBeVisible();
    await expect(page.getByText("user.reinstated").first()).toBeVisible();
  } finally {
    await ctx.close();
    await db
      .from("profiles")
      .update({ suspended_at: null })
      .eq("id", target.id);
    await db.auth.admin.updateUserById(target.id, { ban_duration: "none" });
    await db.from("feature_flags").delete().eq("key", flag);
    await db.from("site_banners").delete().like("message->>en", "E2E banner%");
    await db.from("faqs").delete().like("question->>en", "E2E question%");
    void adm;
  }
});
