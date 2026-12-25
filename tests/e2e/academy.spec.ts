import { expect, test } from "@playwright/test";
import { admin, ensureUser, phones, signIn, userIdOf } from "./helpers";

test.describe.configure({ mode: "serial" });

test("instructor builds a course, moderator approves, learner completes it and gets a verifiable certificate", async ({
  browser,
}, info) => {
  test.setTimeout(480_000);
  const p = phones(info);
  const title = `E2E Welding Basics ${info.project.name}`;
  const db = admin();

  const instructor = await ensureUser(p.aInstructor, { onboarded: true });
  const learner = await ensureUser(p.aLearner, { onboarded: true });
  await ensureUser(p.aAdmin, { onboarded: true, role: "admin" });
  // clean slate
  await db.from("courses").delete().eq("instructor_id", instructor.id);
  await db.from("credentials").delete().eq("user_id", learner.id);
  await db.from("user_skills").delete().eq("user_id", learner.id);
  await db.from("enrollments").delete().eq("user_id", learner.id);
  const { data: skill } = await db
    .from("skills")
    .select("id")
    .eq("slug", "welding")
    .single();

  // ---------------------------------------------------------------- instructor
  const ictx = await browser.newContext();
  const ip = await ictx.newPage();
  await signIn(ip, p.aInstructor);
  await expect(ip).toHaveURL(/\/en\/dashboard/);
  await ip.goto("/en/studio");
  await expect(async () => {
    await ip.getByLabel("Course title").fill(title);
    await ip.getByRole("button", { name: "Create course" }).click();
    await expect(ip).toHaveURL(/\/en\/studio\/[0-9a-f-]{36}$/, {
      timeout: 8_000,
    });
  }).toPass({ timeout: 60_000 });
  const courseId = ip.url().split("/").pop()!;

  // details
  await ip
    .getByLabel("Description")
    .fill("Learn to weld safely and professionally.");
  await ip.getByRole("button", { name: "Save details" }).click();
  await expect(ip.getByText("Saved.").first()).toBeVisible();

  // module
  await ip.locator("#new-module").fill("Getting started");
  await ip.getByRole("button", { name: "Add module" }).click();
  await expect(
    ip.getByRole("region", { name: "Getting started" }),
  ).toBeVisible();
  const mod = ip.getByRole("region", { name: "Getting started" });

  // text lesson
  await mod.getByLabel("Lesson title").fill("Safety first");
  await mod.getByLabel("Type").selectOption("text");
  await mod.getByRole("button", { name: "Add lesson" }).click();
  const lessonForm = mod.locator("form", {
    has: ip.getByRole("button", { name: "Save lesson" }),
  });
  await lessonForm
    .getByLabel("Lesson text")
    .fill("Always wear a mask and gloves.");
  await lessonForm.getByRole("button", { name: "Save lesson" }).click();
  await expect(ip.getByText("Saved.").first()).toBeVisible();

  // quiz lesson with one question
  await mod.getByLabel("Lesson title").last().fill("Safety quiz");
  await mod.getByLabel("Type").selectOption("quiz");
  await mod.getByRole("button", { name: "Add lesson" }).click();
  await expect(mod.getByRole("button", { name: "Add question" })).toBeVisible();
  await mod.getByRole("button", { name: "Add question" }).click();
  await mod.getByLabel("Question", { exact: true }).fill("What must you wear?");
  await mod.getByLabel("Option 1", { exact: true }).fill("Nothing");
  await mod.getByLabel("Option 2", { exact: true }).fill("A mask");
  await mod.getByLabel("Option 2 is correct").check();
  await mod.getByRole("button", { name: "Save question" }).click();
  await expect(mod.getByText("1. What must you wear?")).toBeVisible();

  // skills (set directly: the picker is covered by onboarding tests) + submit
  await db
    .from("course_skills")
    .insert({ course_id: courseId, skill_id: skill!.id, level_gained: 3 });
  await ip.getByRole("button", { name: "Submit for review" }).click();
  await expect(ip.getByText("Submitted for review.").first()).toBeVisible();
  await expect(ip.getByText("This course is locked")).toBeVisible();

  // ----------------------------------------------------------------- moderator
  const actx = await browser.newContext();
  const ap = await actx.newPage();
  await signIn(ap, p.aAdmin);
  await expect(ap).toHaveURL(/\/en\/dashboard/);
  await ap.goto("/en/admin/courses");
  const card = ap
    .getByRole("listitem")
    .filter({ has: ap.getByRole("heading", { name: title }) });
  await expect(card).toBeVisible();
  await expect(async () => {
    if (await card.isVisible())
      await card.getByRole("button", { name: "Approve and publish" }).click();
    await expect(card).toBeHidden({ timeout: 20_000 }); // dev-mode action compile can be slow
  }).toPass({ timeout: 90_000 });

  const { data: course } = await db
    .from("courses")
    .select("slug, status")
    .eq("id", courseId)
    .single();
  expect(course!.status).toBe("published");

  // ------------------------------------------------------------------- learner
  const lctx = await browser.newContext();
  const lp = await lctx.newPage();
  // the catalog is public
  await lp.goto("/en/courses");
  await expect(
    lp.getByRole("link", { name: new RegExp(title) }).first(),
  ).toBeVisible();
  await signIn(lp, p.aLearner);
  await expect(lp).toHaveURL(/\/en\/dashboard/);
  await lp.goto(`/en/courses/${course!.slug}`);
  await expect(
    lp.getByRole("heading", { name: title, level: 1 }),
  ).toBeVisible();
  await expect(async () => {
    await lp.getByRole("button", { name: "Enroll for free" }).click();
    await expect(lp).toHaveURL(new RegExp(`/en/learn/${course!.slug}`), {
      timeout: 8_000,
    });
  }).toPass({ timeout: 60_000 });

  await expect(
    lp.getByRole("heading", { name: "Safety first", level: 1 }),
  ).toBeVisible();
  await expect(lp.getByText("Always wear a mask and gloves.")).toBeVisible();
  await lp.getByRole("button", { name: "Complete and continue" }).click();
  await expect(
    lp.getByRole("heading", { name: "Safety quiz", level: 1 }),
  ).toBeVisible();

  // answer keys never reach the browser
  const html = await lp.content();
  expect(html).not.toMatch(/"answer"\s*:/);
  expect(html).not.toMatch(/is_correct/);

  await lp.getByLabel("Nothing").check();
  await lp.getByRole("button", { name: "Submit answers" }).click();
  await expect(lp.getByText(/You scored 0%/)).toBeVisible();
  await lp.getByRole("button", { name: /Try again/ }).click();
  await lp.getByLabel("A mask").check();
  await lp.getByRole("button", { name: "Submit answers" }).click();
  await expect(lp.getByText("Passed with 100%!")).toBeVisible();

  await lp.goto(`/en/learn/${course!.slug}`);
  await expect(lp.getByText("You completed this course!")).toBeVisible();
  await lp.getByRole("link", { name: "View your certificate" }).click();
  await expect(lp).toHaveURL(/\/en\/verify\/[A-Z0-9-]+/);
  await expect(lp.getByText(title).first()).toBeVisible();

  // passport gained the course skill with the "course" trust source
  const { data: us } = await db
    .from("user_skills")
    .select("source")
    .eq("user_id", await userIdOf(p.aLearner))
    .eq("skill_id", skill!.id)
    .single();
  expect(us!.source).toBe("course");

  await Promise.all([ictx.close(), actx.close(), lctx.close()]);

  // leave no published course behind (pgTAP runs against the same project and expects an empty catalogue)
  await db.from("credentials").delete().eq("user_id", learner.id);
  await db.from("courses").delete().eq("instructor_id", instructor.id);
});
