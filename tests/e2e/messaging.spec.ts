import { expect, test } from "@playwright/test";
import { admin, ensureUser, phones, signIn } from "./helpers";

test("messaging: application thread, live delivery, read receipt, report and block", async ({
  browser,
}, info) => {
  test.setTimeout(300_000);
  const p = phones(info);
  const db = admin();
  const suffix = `${info.project.name}-${Date.now() % 100000}`;
  const cand = await ensureUser(p.msgA, { onboarded: true });
  const rec = await ensureUser(p.msgB, { onboarded: true });
  await db.from("user_blocks").delete().eq("blocker_id", cand.id);
  await db.from("user_blocks").delete().eq("blocker_id", rec.id);
  await db.from("applications").delete().eq("applicant_id", cand.id);

  const { data: org, error: orgErr } = await db
    .from("organizations")
    .insert({
      type: "company",
      name: `E2E Msg Co ${suffix}`,
      slug: `e2e-msg-${suffix}`.toLowerCase(),
      city: "Douala",
      verification: "verified",
      verified_at: new Date().toISOString(),
      created_by: rec.id,
    })
    .select("id")
    .single();
  if (orgErr) throw orgErr;
  await db
    .from("organization_members")
    .insert({ org_id: org!.id, user_id: rec.id, role: "owner" });
  const { data: job, error: jobErr } = await db
    .from("jobs")
    .insert({
      org_id: org!.id,
      posted_by: rec.id,
      title: `E2E Msg Job ${suffix}`,
      description:
        "A job used by the messaging end to end test. It has a long enough description to pass every gate.",
      city: "Douala",
      status: "published",
      published_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 30 * 86400_000).toISOString(),
    })
    .select("id")
    .single();
  if (jobErr) throw jobErr;
  const { data: app, error: appErr } = await db
    .from("applications")
    .insert({ job_id: job!.id, applicant_id: cand.id, status: "applied" })
    .select("id")
    .single();
  if (appErr) throw appErr;

  const cctx = await browser.newContext();
  const rctx = await browser.newContext();
  try {
    const cp = await cctx.newPage();
    await signIn(cp, p.msgA);
    await expect(cp).toHaveURL(/\/en\/(dashboard|onboarding|settings)/, {
      timeout: 30_000,
    });
    const rp = await rctx.newPage();
    await signIn(rp, p.msgB);
    await expect(rp).toHaveURL(/\/en\/(dashboard|onboarding|settings)/, {
      timeout: 30_000,
    });

    // candidate opens the thread from the application and writes
    await cp.goto(`/en/applications/${app!.id}`);
    await cp.waitForLoadState("networkidle");
    await cp.getByRole("button", { name: "Message" }).click();
    await expect(cp).toHaveURL(/\/en\/messages\/[0-9a-f-]{36}/, {
      timeout: 20_000,
    });
    const threadUrl = cp.url();
    await cp.waitForLoadState("networkidle");
    await cp.getByLabel("Your message").fill("Hello, is the role still open?");
    await cp.getByRole("button", { name: "Send", exact: true }).click();
    await expect(cp.getByText("Hello, is the role still open?")).toBeVisible();

    // recruiter sees the unread count in the inbox and opens the thread
    await rp.goto("/en/messages");
    await expect(rp.getByText("Hello, is the role still open?")).toBeVisible();
    await rp
      .getByRole("link", { name: /E2E 699/ })
      .first()
      .click();
    await expect(rp).toHaveURL(/\/en\/messages\/[0-9a-f-]{36}/);
    await rp.waitForLoadState("networkidle");
    await rp.waitForTimeout(5000); // Realtime subscription

    // live delivery both ways, and the read receipt
    await cp.waitForTimeout(5000);
    await rp.getByLabel("Your message").fill("Yes, please send your CV.");
    await rp.getByRole("button", { name: "Send", exact: true }).click();
    await expect(cp.getByText("Yes, please send your CV.")).toBeVisible({
      timeout: 20_000,
    });
    await rp.getByLabel("Your message").fill("Thanks!");
    await cp.getByLabel("Your message").fill("Sent it just now.");
    await cp.getByRole("button", { name: "Send", exact: true }).click();
    await expect(rp.getByText("Sent it just now.")).toBeVisible({
      timeout: 20_000,
    });
    await expect(cp.getByText("Seen")).toBeVisible({ timeout: 20_000 });

    // the recruiter was notified once in the database
    const { data: notes } = await db
      .from("notifications")
      .select("id")
      .eq("user_id", rec.id)
      .eq("kind", "message.new");
    expect((notes ?? []).length).toBeGreaterThanOrEqual(1);

    // report the candidate's message and block them: replies are refused
    await rp.reload();
    await rp.waitForLoadState("networkidle");
    await rp.getByRole("button", { name: "Report" }).first().click();
    await rp.getByLabel("Also block this person").check();
    await rp.getByRole("button", { name: "Send report" }).click();
    await expect(
      rp.getByText("Thanks, our team will review it."),
    ).toBeVisible();
    await expect
      .poll(async () => {
        const { data } = await db
          .from("reports")
          .select("id")
          .eq("reporter_id", rec.id)
          .eq("target_type", "message");
        return (data ?? []).length;
      })
      .toBeGreaterThanOrEqual(1);
    await expect(rp.getByText("You blocked this person")).toBeVisible({
      timeout: 15_000,
    });

    // the candidate can no longer reply
    await cp.goto(threadUrl);
    await cp.waitForLoadState("networkidle");
    await expect(
      cp.getByText("You can't reply to this conversation."),
    ).toBeVisible();
  } finally {
    await cctx.close();
    await rctx.close();
    await db.from("organizations").delete().eq("id", org!.id);
    await db.from("applications").delete().eq("applicant_id", cand.id);
    await db.from("user_blocks").delete().eq("blocker_id", rec.id);
  }
});
