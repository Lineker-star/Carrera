import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { admin, ensureUser, phones, signIn } from "./helpers";

const MTN_OK = "677123401";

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

test("gigs: listing, quote, escrow funding, delivery, release, review and payout balance", async ({
  browser,
}, info) => {
  test.setTimeout(420_000);
  const p = phones(info);
  const db = admin();
  const tag = `${info.project.name}${Date.now() % 100000}`;
  const worker = await ensureUser(p.gigW, { onboarded: true });
  const client = await ensureUser(p.gigC, { onboarded: true });

  // clean slate (ledger rows are restricted, so remove them before the orders)
  const { data: oldOrders } = await db
    .from("orders")
    .select("id")
    .eq("user_id", client.id);
  const orderIds = (oldOrders ?? []).map((o) => o.id);
  if (orderIds.length) {
    await db.from("gig_milestones").delete().in("order_id", orderIds);
    await db.from("ledger_entries").delete().in("order_id", orderIds);
  }
  await db.from("gig_quotes").delete().eq("client_id", client.id);
  await db.from("orders").delete().eq("user_id", client.id);
  await db
    .from("ledger_entries")
    .delete()
    .eq("account", `instructor:${worker.id}`);
  await db.from("gig_listings").delete().eq("worker_id", worker.id);
  await db
    .from("feature_flags")
    .update({ enabled: true })
    .eq("key", "payments_live");

  const wctx = await browser.newContext();
  const cctx = await browser.newContext();
  try {
    const wp = await wctx.newPage();
    await signIn(wp, p.gigW);
    await expect(wp).toHaveURL(/\/en\/(dashboard|onboarding|settings)/, {
      timeout: 30_000,
    });
    const cp = await cctx.newPage();
    await signIn(cp, p.gigC);
    await expect(cp).toHaveURL(/\/en\/(dashboard|onboarding|settings)/, {
      timeout: 30_000,
    });

    // worker publishes a listing
    await wp.goto("/en/gigs/mine");
    await wp.waitForLoadState("networkidle");
    await wp.getByLabel("Title").fill(`E2E Plumber ${tag}`);
    await wp.getByLabel("Starting price (XAF)").fill("5000");
    await wp.getByRole("button", { name: "Publish listing" }).click();
    await expect(
      wp.getByRole("heading", { name: `E2E Plumber ${tag}` }),
    ).toBeVisible({
      timeout: 20_000,
    });
    await audit(wp, "/en/gigs/mine");

    // client finds it and asks for a quote
    await cp.goto(`/en/gigs?q=${encodeURIComponent(`E2E Plumber ${tag}`)}`);
    await cp.waitForLoadState("networkidle");
    await audit(cp, "/en/gigs");
    await cp
      .getByRole("link", { name: new RegExp(`E2E Plumber ${tag}`) })
      .click();
    await expect(cp).toHaveURL(/\/en\/gigs\/[0-9a-f-]{36}/);
    await cp.waitForLoadState("networkidle");
    await cp
      .getByLabel("What do you need?")
      .fill("Fix the kitchen tap and check the pipes.");
    await cp.getByRole("button", { name: "Request quote" }).click();
    await expect(cp.getByText("Quote requested").first()).toBeVisible({
      timeout: 20_000,
    });
    await cp.goto("/en/gigs/quotes");
    await cp
      .getByRole("link", { name: new RegExp(`E2E Plumber ${tag}`) })
      .click();
    await expect(cp).toHaveURL(/\/en\/gigs\/quotes\/[0-9a-f-]{36}/);
    const quoteUrl = cp.url();

    // worker quotes one milestone
    await wp.goto(quoteUrl);
    await wp.waitForLoadState("networkidle");
    await wp.getByLabel("Milestone 1").fill("Repair and test");
    await wp.getByLabel("Amount (XAF)").first().fill("8000");
    await wp.getByRole("button", { name: "Send quote" }).click();
    await expect(wp.getByText("Quote sent").first()).toBeVisible({
      timeout: 20_000,
    });

    // client accepts and funds the milestone through the mock mobile money provider
    await cp.goto(quoteUrl);
    await cp.waitForLoadState("networkidle");
    await cp.getByRole("button", { name: "Accept quote" }).click();
    await expect(
      cp.getByRole("link", { name: "Pay this milestone" }),
    ).toBeVisible({
      timeout: 20_000,
    });
    await audit(cp, "/en/gigs/quotes/[id]");
    await cp.getByRole("link", { name: "Pay this milestone" }).click();
    await expect(cp).toHaveURL(/\/en\/checkout\//);
    await cp.getByLabel("Mobile money number").fill(MTN_OK);
    await cp.getByRole("button", { name: /^Pay / }).click();
    await expect(cp).toHaveURL(/\/en\/orders\//, { timeout: 30_000 });
    await expect
      .poll(
        async () =>
          (
            await db
              .from("gig_milestones")
              .select("status")
              .eq("position", 1)
              .in(
                "quote_id",
                (
                  await db
                    .from("gig_quotes")
                    .select("id")
                    .eq("client_id", client.id)
                ).data!.map((q) => q.id),
              )
              .single()
          ).data?.status,
        { timeout: 60_000 },
      )
      .toBe("funded");

    // worker delivers
    await wp.goto(quoteUrl);
    await wp.waitForLoadState("networkidle");
    await wp.getByLabel("Delivery note").fill("Tap replaced, pipes checked.");
    await wp.getByRole("button", { name: "Mark as delivered" }).click();
    await expect(
      wp.getByText("Delivered", { exact: true }).first(),
    ).toBeVisible({
      timeout: 20_000,
    });

    // client approves and the worker is credited 90%
    await cp.goto(quoteUrl);
    await cp.waitForLoadState("networkidle");
    await cp
      .getByRole("button", { name: "Approve and release payment" })
      .click();
    await expect(cp.getByText("Paid out").first()).toBeVisible({
      timeout: 20_000,
    });
    const { data: credits } = await db
      .from("ledger_entries")
      .select("amount_minor")
      .eq("account", `instructor:${worker.id}`)
      .eq("direction", "credit");
    expect(credits!.reduce((s, r) => s + r.amount_minor, 0)).toBe(7200);

    // review
    await cp.getByLabel("Comment (optional)").fill("Quick and tidy.");
    await cp.getByRole("button", { name: "Send review" }).click();
    await expect
      .poll(
        async () =>
          (
            await db
              .from("gig_reviews")
              .select("id")
              .eq("reviewee_id", worker.id)
          ).data?.length,
        { timeout: 20_000 },
      )
      .toBeGreaterThan(0);

    // French pages render
    await cp.goto("/fr/gigs");
    await expect(cp.getByRole("heading", { name: "Missions" })).toBeVisible();
  } finally {
    await wctx.close();
    await cctx.close();
  }
});
