import {
  Document,
  Page,
  renderToBuffer,
  Text,
  View,
} from "@react-pdf/renderer";
import { expect, test } from "@playwright/test";
import { Document as DocxDocument, Packer, Paragraph } from "docx";
import { createElement } from "react";
import {
  admin,
  deleteOrgsOwnedBy,
  ensureUser,
  phones,
  signIn,
} from "./helpers";

test.describe.configure({ mode: "serial" });

const CV_LINES = [
  "Marie Nkoa",
  "Site Welder",
  "Email: marie@example.com Phone: 699 00 00 33",
  "Skills: Welding, Safety",
  "Welder, Douala Steelworks, 2019 - 2023",
  "Bachelor in Mechanical Engineering, University of Douala, 2014 - 2017",
];

async function pdf(lines: string[]) {
  const doc = createElement(
    Document,
    null,
    createElement(
      Page,
      { size: "A4" },
      createElement(
        View,
        null,
        ...lines.map((l, i) => createElement(Text, { key: i }, l)),
      ),
    ),
  );
  return Buffer.from(await renderToBuffer(doc as never));
}
async function docx(lines: string[]) {
  return Buffer.from(
    await Packer.toBuffer(
      new DocxDocument({
        sections: [{ children: lines.map((l) => new Paragraph(l)) }],
      }),
    ),
  );
}

test("assistant: grounded chat, quota, CV analysis to passport, career path, interview coach, cover letter and admin usage", async ({
  browser,
}, info) => {
  test.setTimeout(300_000);
  const p = phones(info);
  const db = admin();
  const suffix = info.project.name;
  const jobTitle = `E2E Assistant Welder ${suffix}`;

  await deleteOrgsOwnedBy(p.aiAdmin);
  const user = await ensureUser(p.aiUser, { onboarded: true });
  const adm = await ensureUser(p.aiAdmin, { onboarded: true, role: "admin" });
  const clean = async () => {
    await db.from("ai_conversations").delete().eq("user_id", user.id);
    await db.from("ai_interviews").delete().eq("user_id", user.id);
    await db.from("cv_analyses").delete().eq("user_id", user.id);
    await db.from("ai_usage_daily").delete().eq("user_id", user.id);
    await db.from("user_skills").delete().eq("user_id", user.id);
    await db.from("experiences").delete().eq("user_id", user.id);
    await db.from("educations").delete().eq("user_id", user.id);
    await db.from("applications").delete().eq("applicant_id", user.id);
  };
  await clean();

  const { data: org, error: orgErr } = await db
    .from("organizations")
    .insert({
      type: "company",
      name: `E2E AI Co ${suffix}`,
      slug: `e2e-ai-${suffix}`,
      city: "Douala",
      verification: "verified",
      verified_at: new Date().toISOString(),
      created_by: adm.id,
    })
    .select("id")
    .single();
  if (orgErr) throw orgErr;
  await db
    .from("organization_members")
    .insert({ org_id: org!.id, user_id: adm.id, role: "owner" });
  const { data: skill } = await db
    .from("skills")
    .select("id")
    .eq("slug", "welding")
    .single();
  const { data: job, error: jobErr } = await db
    .from("jobs")
    .insert({
      org_id: org!.id,
      posted_by: adm.id,
      title: jobTitle,
      description:
        "We need a welder for steel structures in Douala. You will read blueprints, weld safely and support the workshop team every day.",
      city: "Douala",
      status: "published",
      published_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    })
    .select("id")
    .single();
  if (jobErr) throw jobErr;
  await db.from("job_skills").insert({
    job_id: job!.id,
    skill_id: skill!.id,
    required: true,
    min_level: 3,
  });

  try {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await signIn(page, p.aiUser);
    await expect(page).not.toHaveURL(/sign-in|verify/, { timeout: 30_000 });

    // ------------------------------------------------------------------ grounded chat
    await page.goto("/en/assistant");
    const box = page.getByLabel("Your message");
    await expect(async () => {
      await box.fill("Find me a welder job");
      await box.press("Enter");
      await expect(
        page.getByRole("link", { name: jobTitle }).first(),
      ).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 60_000 });
    await expect(page.getByRole("log").getByText("I found:")).toBeVisible();

    await expect(page.getByText("Thinking…")).toHaveCount(0);
    await expect(async () => {
      await box.fill("FAKEJOB find me a job");
      await box.press("Enter");
      await expect(page.getByText("2 of 30 requests used today")).toBeVisible({
        timeout: 5_000,
      });
    }).toPass({ timeout: 30_000 });
    await expect(page.getByText("Ghost Corp").first()).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.locator('a[href*="dead"]')).toHaveCount(0);

    // ------------------------------------------------------------------ CV analyzer (PDF then DOCX)
    await page.goto("/en/assistant/cv");
    await page.getByLabel("CV file").setInputFiles({
      name: "cv.pdf",
      mimeType: "application/pdf",
      buffer: await pdf(CV_LINES),
    });
    await page
      .getByRole("button", { name: "Analyze my CV" })
      .dispatchEvent("click");
    await expect(page).toHaveURL(/\/assistant\/cv\/[0-9a-f-]{36}$/, {
      timeout: 60_000,
    });
    await expect(
      page.getByRole("heading", { name: "Suggestions" }),
    ).toBeVisible();
    await expect(page.getByText("Welding", { exact: true })).toBeVisible();
    await expect(
      page.getByText("/ 100").or(page.getByText("/100")).first(),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Apply to my passport" })
      .dispatchEvent("click");
    await expect(async () => {
      const { count } = await db
        .from("user_skills")
        .select("skill_id", { count: "exact", head: true })
        .eq("user_id", user.id);
      expect(count).toBeGreaterThan(0);
      const exp = await db
        .from("experiences")
        .select("title, company")
        .eq("user_id", user.id);
      expect(exp.data?.[0]?.company).toMatch(/Douala/);
      const edu = await db
        .from("educations")
        .select("institution")
        .eq("user_id", user.id);
      expect(edu.data?.length).toBeGreaterThan(0);
    }).toPass({ timeout: 30_000 });

    await page.goto("/en/assistant/cv");
    await page.getByLabel("CV file").setInputFiles({
      name: "cv.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: await docx(CV_LINES),
    });
    await page
      .getByRole("button", { name: "Analyze my CV" })
      .dispatchEvent("click");
    await expect(page).toHaveURL(/\/assistant\/cv\/[0-9a-f-]{36}$/, {
      timeout: 60_000,
    });

    // ------------------------------------------------------------------ career path (deterministic, platform data only)
    await page.goto("/en/assistant/path?role=welder");
    await expect(
      page.getByRole("heading", { name: /Path to: welder/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Learning path/ }),
    ).toBeVisible();

    // ------------------------------------------------------------------ interview coach
    await page.goto("/en/assistant/coach");
    await page.getByLabel("Role", { exact: true }).fill("Site supervisor");
    await page
      .getByRole("button", { name: "Start practice" })
      .dispatchEvent("click");
    await expect(page).toHaveURL(/\/assistant\/coach\/[0-9a-f-]{36}$/, {
      timeout: 60_000,
    });
    await page
      .getByLabel("Your answer")
      .fill(
        "In my last role I coordinated a team of five welders and finished the project two days early.",
      );
    await page
      .getByRole("button", { name: "Get feedback" })
      .dispatchEvent("click");
    await expect(page.getByRole("region", { name: "Feedback" })).toBeVisible({
      timeout: 60_000,
    });
    await page
      .getByRole("button", { name: "Finish and get summary" })
      .dispatchEvent("click");
    await expect(
      page.getByRole("region", { name: "Session summary" }),
    ).toBeVisible({ timeout: 60_000 });

    // ------------------------------------------------------------------ cover letter draft on the apply form
    await page.goto(`/en/j/${job!.id}`);
    await page.getByRole("button", { name: "Apply now" }).click();
    await page
      .getByRole("button", { name: "Draft with AI" })
      .dispatchEvent("click");
    await expect(page.getByLabel("Cover letter (optional)")).toHaveValue(
      /Dear hiring manager/,
      { timeout: 60_000 },
    );

    // ------------------------------------------------------------------ quota enforced
    await db
      .from("ai_usage_daily")
      .upsert(
        { user_id: user.id, messages: 30 },
        { onConflict: "user_id,day" },
      );
    const res = await page.request.post("/api/ai/chat", {
      data: {
        messages: [
          { id: "m1", role: "user", parts: [{ type: "text", text: "hello" }] },
        ],
        locale: "en",
      },
    });
    expect(res.status()).toBe(429);
    expect((await res.json()).error.code).toBe("ai_quota_reached");
    await page.goto("/en/assistant");
    await expect(page.getByText(/used today's 30 AI requests/)).toBeVisible();

    // ------------------------------------------------------------------ admin sees usage and cost
    const actx = await browser.newContext();
    const ap = await actx.newPage();
    await signIn(ap, p.aiAdmin);
    await expect(ap).not.toHaveURL(/sign-in|verify/, { timeout: 30_000 });
    await ap.goto("/en/admin/ai");
    await expect(ap.getByRole("heading", { name: "AI usage" })).toBeVisible();
    await expect(
      ap.getByRole("heading", { name: "Monthly budget" }),
    ).toBeVisible();
    await expect(ap.getByRole("heading", { name: "By feature" })).toBeVisible();
    await actx.close();
    await ctx.close();
  } finally {
    await clean();
    await db.from("organizations").delete().eq("id", org!.id);
  }
});
