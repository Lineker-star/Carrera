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

test("network: connect, post, group, event, Q&A and mentor profile", async ({
  page,
}, info) => {
  test.setTimeout(300_000);
  const p = phones(info);
  const db = admin();
  const tag = `${info.project.name}${Date.now() % 100000}`;
  const a = await ensureUser(p.netA, { onboarded: true });
  const b = await ensureUser(p.netB, { onboarded: true });
  await db
    .from("profiles")
    .update({
      full_name: `E2E Net Bob ${info.project.name}`,
      visibility: { profile: "public" },
    })
    .eq("id", b.id);
  // clean slate for both actors
  for (const id of [a.id, b.id]) {
    await db.from("posts").delete().eq("author_id", id);
    await db.from("questions").delete().eq("author_id", id);
    await db.from("events").delete().eq("host_id", id);
    await db.from("groups").delete().eq("created_by", id);
    await db.from("mentor_profiles").delete().eq("user_id", id);
  }
  await db
    .from("connections")
    .delete()
    .or(`requester_id.eq.${a.id},addressee_id.eq.${a.id}`);
  await db
    .from("connections")
    .insert({ requester_id: b.id, addressee_id: a.id, status: "pending" });

  await signIn(page, p.netA);
  await expect(page).toHaveURL(/\/en\/(dashboard|onboarding|settings)/, {
    timeout: 30_000,
  });

  // accept the incoming connection request
  await page.goto("/en/network/people");
  await page.waitForLoadState("networkidle");
  await expect(
    page.getByRole("heading", { name: "Connection requests" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page.getByText("1 connection")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Message" })).toBeVisible();
  await audit(page, "/en/network/people");

  // post, like and comment
  await page.goto("/en/network");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Share an update").fill(`Hello network ${tag}`);
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText(`Hello network ${tag}`)).toBeVisible({
    timeout: 20_000,
  });
  const mine = page
    .getByRole("article")
    .filter({ hasText: `Hello network ${tag}` });
  await mine.getByRole("button", { name: /^Like/ }).click();
  await expect(mine.getByRole("button", { name: /^Like/ })).toHaveAttribute(
    "aria-pressed",
    "true",
    { timeout: 20_000 },
  );
  await audit(page, "/en/network");
  await page
    .getByRole("link", { name: /comments/ })
    .first()
    .click();
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Add a comment").fill(`Nice one ${tag}`);
  await page.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(page.getByText(`Nice one ${tag}`)).toBeVisible({
    timeout: 20_000,
  });

  // group + group post
  await page.goto("/en/network/groups");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Name").fill(`E2E Group ${tag}`);
  await page.getByRole("button", { name: "Create group" }).click();
  await expect(page).toHaveURL(/\/en\/network\/groups\/e2e-group/, {
    timeout: 20_000,
  });
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Share an update").fill(`Group post ${tag}`);
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText(`Group post ${tag}`)).toBeVisible({
    timeout: 20_000,
  });

  // event with RSVP
  await page.goto("/en/network/events");
  await page.waitForLoadState("networkidle");
  const start = new Date(Date.now() + 3 * 86400_000);
  const local = new Date(start.getTime() - start.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  await page.getByLabel("Title").fill(`E2E Meetup ${tag}`);
  await page.getByLabel("Event link (https)").fill("https://example.com/meet");
  await page.getByLabel("Starts").fill(local);
  await page.getByRole("button", { name: "Create event" }).click();
  await expect(page.getByText(`E2E Meetup ${tag}`).first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: `E2E Meetup ${tag}` })
      .getByRole("button", { name: "I'm going" }),
  ).toHaveAttribute("aria-pressed", "true");
  await audit(page, "/en/network/events");

  // Q&A: ask, answer, accept
  await page.goto("/en/network/questions");
  await page.waitForLoadState("networkidle");
  await page
    .getByLabel("Question", { exact: true })
    .fill(`How do I prepare ${tag}?`);
  await page.getByRole("button", { name: "Post question" }).click();
  await expect(page).toHaveURL(/\/en\/network\/questions\/[0-9a-f-]{36}/, {
    timeout: 20_000,
  });
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Your answer").fill(`Practise out loud ${tag}`);
  await page.getByRole("button", { name: "Post answer" }).click();
  await expect(page.getByText(`Practise out loud ${tag}`)).toBeVisible({
    timeout: 20_000,
  });
  await page.getByRole("button", { name: "Accept answer" }).click();
  await expect(page.getByText("Accepted answer")).toBeVisible({
    timeout: 20_000,
  });

  // mentor profile
  await page.goto("/en/network/mentors");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Headline").fill(`Mentor ${tag}`);
  await page.getByLabel("Expertise").fill("react, interviews");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved")).toBeVisible({
    timeout: 20_000,
  });
  // keep controls clear of the fixed mobile bottom nav before the audit (axe measures the visible area)
  await page
    .locator("#mentor-q")
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  await audit(page, "/en/network/mentors");

  // French page renders
  await page.goto("/fr/network");
  await expect(
    page.getByRole("heading", { name: /fil de votre réseau/i }),
  ).toBeVisible();
});
