import { expect, test } from "@playwright/test";
import {
  admin,
  deleteOrgsOwnedBy,
  ensureUser,
  phones,
  signIn,
} from "./helpers";

test.describe.configure({ mode: "serial" });

test("employer posts a job, seeker finds and applies, employer moves the candidate and the seeker is notified", async ({
  browser,
}, info) => {
  test.setTimeout(240_000);
  const p = phones(info);
  const db = admin();
  const suffix = info.project.name;
  const title = `E2E Site Welder ${suffix}`;

  await deleteOrgsOwnedBy(p.jEmployer);
  const employer = await ensureUser(p.jEmployer, { onboarded: true });
  const seeker = await ensureUser(p.jSeeker, { onboarded: true });
  await db.from("applications").delete().eq("applicant_id", seeker.id);
  await db.from("user_skills").delete().eq("user_id", seeker.id);
  await db.from("notifications").delete().eq("user_id", seeker.id);

  const slug = `e2e-jobs-${suffix}`;
  const { data: org, error: orgErr } = await db
    .from("organizations")
    .insert({
      type: "company",
      name: `E2E Hiring Co ${suffix}`,
      slug,
      city: "Douala",
      verification: "verified",
      verified_at: new Date().toISOString(),
      created_by: employer.id,
    })
    .select("id")
    .single();
  if (orgErr) throw orgErr;
  await db
    .from("organization_members")
    .insert({ org_id: org!.id, user_id: employer.id, role: "owner" });
  const { data: skill } = await db
    .from("skills")
    .select("id")
    .eq("slug", "welding")
    .single();
  await db
    .from("user_skills")
    .insert({ user_id: seeker.id, skill_id: skill!.id, level: 3 });

  try {
    // ------------------------------------------------------------ employer posts
    const ectx = await browser.newContext();
    const ep = await ectx.newPage();
    await signIn(ep, p.jEmployer);
    await expect(ep).not.toHaveURL(/sign-in|verify/, { timeout: 30_000 });
    await ep.goto(`/en/org/${slug}/jobs/new`);
    await expect(async () => {
      await ep.locator("#jf-title").fill(title);
      await ep
        .locator("#jf-desc")
        .fill(
          "We need a reliable site welder to join our Douala fabrication team. You will weld structural steel, read drawings and follow safety procedures every day.",
        );
      await ep.locator("#jf-city").fill("Douala");
      await ep.locator("#jf-title").press("Enter");
      await expect(ep).toHaveURL(/\/jobs\/[0-9a-f-]{36}$/, { timeout: 8_000 });
    }).toPass({ timeout: 60_000 });
    const jobId = ep.url().split("/").pop()!;
    await db.from("job_skills").insert({
      job_id: jobId,
      skill_id: skill!.id,
      required: true,
      min_level: 2,
    });
    await ep.reload();
    await ep.getByRole("button", { name: "Submit for publishing" }).click();
    await expect(async () => {
      const { data } = await db
        .from("jobs")
        .select("status")
        .eq("id", jobId)
        .single();
      expect(data?.status).toBe("published");
    }).toPass({ timeout: 20_000 });

    // ------------------------------------------------------------ seeker finds + applies
    const sctx = await browser.newContext();
    const sp = await sctx.newPage();
    await signIn(sp, p.jSeeker);
    await expect(sp).not.toHaveURL(/sign-in|verify/, { timeout: 30_000 });
    await sp.goto(`/en/jobs?q=${encodeURIComponent("Site Welder")}`);
    const card = sp.getByRole("link", { name: new RegExp(title) }).first();
    await expect(card).toBeVisible();
    await card.click();
    await expect(sp).toHaveURL(new RegExp(`/j/${jobId}`));
    await expect(sp.getByText("Verified employer").first()).toBeVisible();
    await sp.getByRole("button", { name: "Apply now" }).click();
    await sp
      .getByLabel("Cover letter (optional)")
      .fill("I am a certified welder.");
    await sp.getByRole("button", { name: "Send application" }).click();
    await expect(sp).toHaveURL(/\/applications\/[0-9a-f-]{36}$/, {
      timeout: 20_000,
    });
    const applicationUrl = sp.url();

    // ------------------------------------------------------------ employer ATS
    await ep.goto(`/en/org/${slug}/jobs/${jobId}/ats`);
    const candidate = ep
      .getByRole("button", { name: new RegExp(`^E2E ${p.jSeeker}`) })
      .first();
    await expect(candidate).toBeVisible();
    await candidate.click();
    await expect(
      ep.getByText("Screening answers").or(ep.getByText("Skill match")).first(),
    ).toBeVisible();
    await ep.locator("#note").fill("Private: strong candidate");
    const saveBtn = ep.getByRole("button", { name: "Save note" });
    await expect(saveBtn).toBeEnabled();
    await saveBtn.dispatchEvent("click");
    await expect(async () => {
      const { count } = await db
        .from("application_events")
        .select("id", { count: "exact", head: true })
        .eq("kind", "note");
      expect(count).toBeGreaterThan(0);
    }).toPass({ timeout: 15_000 });
    await ep.locator("#mv").selectOption("screening");
    const moveBtn = ep.getByRole("button", { name: "Move", exact: true });
    await expect(moveBtn).toBeEnabled();
    await moveBtn.dispatchEvent("click");
    await expect(async () => {
      const { data } = await db
        .from("applications")
        .select("status")
        .eq("applicant_id", seeker.id)
        .eq("job_id", jobId)
        .single();
      expect(data?.status).toBe("screening");
    }).toPass({ timeout: 20_000 });

    // ------------------------------------------------------------ seeker sees progress, not notes
    await sp.goto(applicationUrl);
    await expect(sp.getByText("Screening").first()).toBeVisible();
    await expect(sp.getByText("Private: strong candidate")).toHaveCount(0);
    await sp.goto("/en/notifications");
    await expect(sp.getByRole("list").getByRole("link").first()).toBeVisible();

    await ectx.close();
    await sctx.close();
  } finally {
    await db.from("organizations").delete().eq("id", org!.id);
    await db.from("applications").delete().eq("applicant_id", seeker.id);
    await db.from("user_skills").delete().eq("user_id", seeker.id);
    await db.from("notifications").delete().eq("user_id", seeker.id);
  }
});
