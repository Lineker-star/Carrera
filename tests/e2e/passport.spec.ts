import { expect, test } from "@playwright/test";
import { buildPayload, signPayload } from "../../src/lib/credentials";
import { admin, ensureUser, phones, signIn, userIdOf } from "./helpers";

test.describe.configure({ mode: "serial" });

test("passport editor, public profile privacy, endorsement, CV export and credential verification", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(300_000);
  const p = phones(info);
  const handle = `e2e-${info.project.name}`;
  await ensureUser(p.pOwner, { onboarded: true });
  await ensureUser(p.pViewer, { onboarded: true });
  const uid = await userIdOf(p.pOwner);
  const db = admin();
  await db.from("profiles").update({ handle: null }).eq("handle", handle); // free it if another test user held it
  // clean slate
  await db.from("experiences").delete().eq("user_id", uid);
  await db.from("credentials").delete().eq("user_id", uid);
  await db.from("user_skills").delete().eq("user_id", uid);
  await db.from("endorsements").delete().eq("user_id", uid);
  await db
    .from("profiles")
    .update({ handle: null, visibility: {}, headline: "Master welder" })
    .eq("id", uid);
  const { data: skill } = await db
    .from("skills")
    .select("id")
    .eq("slug", "welding")
    .single();
  await db
    .from("user_skills")
    .insert({ user_id: uid, skill_id: skill!.id, level: 4 });

  // --- owner configures the passport
  await signIn(page, p.pOwner);
  await expect(page).toHaveURL(/\/en\/settings/);
  await page.goto("/en/passport");
  await page.waitForLoadState("networkidle");
  await expect(
    page.getByRole("heading", { name: "My Skill Passport", level: 1 }),
  ).toBeVisible();

  await expect(async () => {
    await page.getByLabel("Public address", { exact: true }).fill(handle);
    await page.getByRole("button", { name: "Save address" }).click();
    await expect(page.getByText("Address saved.")).toBeVisible({
      timeout: 5_000,
    });
  }).toPass({ timeout: 60_000 });

  await page.getByLabel("Make my profile public").check();
  await page.getByRole("checkbox", { name: "Experience" }).uncheck(); // keep experience private
  await page.getByRole("button", { name: "Save privacy settings" }).click();
  await expect(page.getByText("Privacy settings saved.")).toBeVisible();

  await page.getByRole("button", { name: "Add experience" }).click();
  await page.getByLabel("Job title").fill("Welder");
  await page.getByLabel("Company").fill("ACME Metalworks");
  await page.getByLabel("Start date").fill("2021-03-01");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("ACME Metalworks")).toBeVisible();

  // --- CV export is a real PDF
  const cv = await page.request.get("/api/cv?lang=en");
  expect(cv.status()).toBe(200);
  expect(cv.headers()["content-type"]).toContain("application/pdf");
  expect((await cv.body()).subarray(0, 5).toString()).toBe("%PDF-");
  expect((await page.request.get("/api/cv?lang=fr")).status()).toBe(200);

  // --- anonymous visitor sees the public profile but not private sections
  const anon = await browser.newContext();
  const pub = await anon.newPage();
  await pub.goto(`/en/u/${handle}`);
  await expect(pub.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(pub.getByText("Master welder")).toBeVisible();
  await expect(
    pub.getByText("Welding", { exact: false }).first(),
  ).toBeVisible();
  await expect(pub.getByText("ACME Metalworks")).toHaveCount(0);
  await expect(pub.getByRole("button", { name: /Endorse/ })).toHaveCount(0);
  const ld = await pub
    .locator('script[type="application/ld+json"]')
    .first()
    .textContent();
  expect(JSON.parse(ld!)["@type"]).toBe("Person");
  const missing = await pub.goto("/en/u/nobody-here-xyz");
  expect(missing?.status()).toBe(404);
  await anon.close();

  // --- another signed-in user can endorse
  const other = await browser.newContext();
  const op = await other.newPage();
  await signIn(op, p.pViewer);
  await expect(op).toHaveURL(/\/en\/settings/);
  await op.goto(`/en/u/${handle}`);
  await op.waitForLoadState("networkidle");
  await expect(async () => {
    await op
      .getByRole("button", { name: /^Endorse/ })
      .first()
      .click();
    await expect(
      op.getByRole("button", { name: /Remove endorsement/ }),
    ).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 60_000 });
  await other.close();
  const { data: count } = await db
    .from("user_skills")
    .select("endorsement_count")
    .eq("user_id", uid)
    .single();
  expect(count?.endorsement_count).toBe(1);

  // --- credential verification: genuine, then tampered
  const key = process.env.CREDENTIAL_SIGNING_KEY!;
  const code =
    `CRR-E2E${info.project.name === "mobile" ? "M" : "D"}-TEST`.slice(0, 13);
  const payload = buildPayload({
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
    code,
    keyId: "k1",
    type: "org_attestation",
    title: {
      en: "Arc welding certificate",
      fr: "Certificat de soudure à l'arc",
    },
    holderId: uid,
    holderName: `E2E ${p.pOwner}`,
    issuerName: "E2E Training Centre",
    issuedAt: new Date(),
  });
  await db.from("credentials").delete().eq("verification_code", code);
  const ins = await db.from("credentials").insert({
    user_id: uid,
    type: "org_attestation",
    title: {
      en: "Arc welding certificate",
      fr: "Certificat de soudure à l'arc",
    },
    issuer_name: "E2E Training Centre",
    verification_code: code,
    payload,
    signature: signPayload(payload, key),
    key_id: "k1",
  });
  expect(ins.error).toBeNull();

  const v = await browser.newContext();
  const vp = await v.newPage();
  await vp.goto(`/en/verify/${code}`);
  await expect(
    vp.getByRole("heading", { name: "Valid credential" }),
  ).toBeVisible();
  await expect(vp.getByText("Arc welding certificate")).toBeVisible();
  await expect(vp.getByRole("img", { name: /QR code/ })).toBeVisible();

  await db
    .from("credentials")
    .update({
      payload: {
        ...payload,
        credentialSubject: { ...payload.credentialSubject, name: "Mallory" },
      },
    })
    .eq("verification_code", code);
  await vp.reload();
  await expect(
    vp.getByRole("heading", { name: "Verification failed" }),
  ).toBeVisible();

  await vp.goto("/en/verify/CRR-NOPE-0000");
  await expect(
    vp.getByRole("heading", { name: "Credential not found" }),
  ).toBeVisible();
  await v.close();
  await db.from("credentials").delete().eq("verification_code", code);
});
