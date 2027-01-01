"use server";

import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/result";
import { authedContext, mapDbError } from "../auth/action-context";
import { acceptUpload, discardUploads, type Ctx } from "../uploads";
import { cvPromptText, detectCvKind, extractCvText } from "../ai/cv";
import { scrubPii } from "../ai/pii";
import {
  coachFeedbackPrompt,
  coachQuestionsPrompt,
  coachSummaryPrompt,
} from "../ai/prompts/coach";
import { cvSystemPrompt } from "../ai/prompts/cv";
import { letterPrompt } from "../ai/prompts/letter";
import { pathNarrativePrompt } from "../ai/prompts/path";
import { runObject, runText, type AiFailure } from "../ai/run";
import {
  answerFeedbackSchema,
  cvAnalysisSchema,
  interviewQuestionsSchema,
  interviewSummarySchema,
  type AnswerFeedback,
  type CvAnalysis,
} from "../ai/schemas";
import { computeSkillGap } from "../ai/skill-gap";

const uuid = z.uuid();
const lang = z.enum(["en", "fr"]);

function aiFail(f: AiFailure): ActionResult<never> {
  return fail(f.code, f.code);
}

async function currentLang(): Promise<"en" | "fr"> {
  return (await getLocale()) === "en" ? "en" : "fr";
}

const cvHits = new Map<string, number[]>();
/** Best-effort per-instance limiter: 5 CV parses per user per minute. */
function allowCvParse(userId: string): boolean {
  const now = Date.now();
  const hits = (cvHits.get(userId) ?? []).filter((t) => now - t < 60_000);
  if (hits.length >= 5) return false;
  hits.push(now);
  cvHits.set(userId, hits);
  if (cvHits.size > 5000) cvHits.clear();
  return true;
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<never>((_, rej) =>
      setTimeout(() => rej(new Error("timeout")), ms),
    ),
  ]);
}

// ------------------------------------------------------------------ CV analyzer
/** Reads a CV from the member's temporary folder and deletes it there straight away, whatever happens. */
async function takeTemporaryCv(
  ctx: Ctx,
  path: string,
): Promise<ActionResult<Buffer>> {
  const folder = `${ctx.user.id}/tmp`;
  const accepted = await acceptUpload(ctx, "cv", folder, path);
  if (!accepted.ok) return accepted;
  try {
    const { data } = await ctx.supabase.storage
      .from("documents")
      .download(path);
    return data
      ? ok(Buffer.from(await data.arrayBuffer()))
      : fail("file_missing", "File not found");
  } finally {
    await discardUploads(ctx, "cv", [path]);
  }
}

export async function analyzeCv(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const upload = z
    .object({ path: z.string().max(300), name: z.string().min(1).max(255) })
    .safeParse(input);
  if (!upload.success) return fail("invalid_input", "Choose a file");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const taken = await takeTemporaryCv(ctx, upload.data.path);
  if (!taken.ok) return taken;
  // cheap guard before any CPU-heavy parsing (the AI quota is only charged afterwards)
  if (!allowCvParse(ctx.user.id))
    return fail("rate_limited", "Too many uploads, wait a minute");
  const buf = taken.data;
  const fileName = upload.data.name;
  const kind = detectCvKind(buf, "", fileName);
  if (!kind) return fail("file_type", "PDF or DOCX only");
  let text: string;
  try {
    text = await withTimeout(extractCvText(buf, kind), 10_000);
  } catch {
    return fail("cv_unreadable", "No text found");
  }
  const res = await runObject({
    userId: ctx.user.id,
    feature: "cv",
    kind: "chat",
    system: cvSystemPrompt(),
    prompt: cvPromptText(text),
    schema: cvAnalysisSchema,
  });
  if (!res.ok) return aiFail(res);
  const { scores, feedback, ...parsed } = res.data;
  const { data, error } = await ctx.supabase
    .from("cv_analyses")
    .insert({
      user_id: ctx.user.id,
      file_name: fileName.slice(0, 200),
      language: parsed.language,
      parsed: parsed as never,
      scores: scores as never,
      feedback: feedback as never,
    })
    .select("id")
    .single();
  if (error) return mapDbError(error);
  revalidatePath("/assistant/cv");
  return ok({ id: data.id });
}

function toDate(v: string | null | undefined): string | null {
  if (!v) return null;
  const m = v.match(/^(\d{4})(?:-(\d{2}))?/);
  if (!m) return null;
  return `${m[1]}-${m[2] ?? "01"}-01`;
}

export async function applyCvToPassport(
  analysisId: string,
): Promise<
  ActionResult<{ skills: number; experiences: number; education: number }>
> {
  if (!uuid.safeParse(analysisId).success)
    return fail("invalid_input", "Invalid analysis");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { supabase, user } = ctx;
  const { data: row } = await supabase
    .from("cv_analyses")
    .select("id, parsed, applied_at")
    .eq("id", analysisId)
    .maybeSingle();
  if (!row) return fail("not_found", "Analysis not found");
  const parsed = row.parsed as unknown as Omit<
    CvAnalysis,
    "scores" | "feedback"
  >;

  // headline and summary only fill gaps: never overwrite what the user wrote
  const { data: prof } = await supabase
    .from("profiles")
    .select("headline, bio")
    .eq("id", user.id)
    .maybeSingle();
  const patch: { headline?: string; bio?: string } = {};
  if (!prof?.headline && parsed.headline)
    patch.headline = parsed.headline.slice(0, 140);
  if (!prof?.bio && parsed.summary) patch.bio = parsed.summary.slice(0, 1200);
  if (Object.keys(patch).length)
    await supabase.from("profiles").update(patch).eq("id", user.id);

  // skills: only ones that exist in the catalogue; level 2 (self-declared, conservative)
  let skills = 0;
  for (const name of parsed.skills.slice(0, 25)) {
    const { data: hits } = await supabase.rpc("search_skills", {
      p_query: name,
      p_limit: 1,
    });
    const hit = hits?.[0];
    if (!hit) continue;
    const { error } = await supabase
      .from("user_skills")
      .upsert(
        { user_id: user.id, skill_id: hit.id, level: 2 },
        { onConflict: "user_id,skill_id", ignoreDuplicates: true },
      );
    if (!error) skills++;
  }

  const { data: existingExp } = await supabase
    .from("experiences")
    .select("title, company")
    .eq("user_id", user.id);
  const seen = new Set(
    (existingExp ?? []).map((e) =>
      `${e.title}|${e.company ?? ""}`.toLowerCase(),
    ),
  );
  let experiences = 0;
  for (const e of parsed.experiences) {
    const key = `${e.title}|${e.company ?? ""}`.toLowerCase();
    if (seen.has(key)) continue;
    const start = toDate(e.start);
    if (
      !start ||
      !e.company ||
      e.company.trim().length < 2 ||
      e.title.trim().length < 2
    )
      continue;
    const end = toDate(e.end);
    const { error } = await supabase.from("experiences").insert({
      user_id: user.id,
      title: e.title.trim().slice(0, 120),
      company: e.company.trim().slice(0, 120),
      start_date: start,
      end_date: end && end >= start ? end : null,
      description: e.description?.slice(0, 1500) ?? null,
    });
    if (!error) experiences++;
  }

  const { data: existingEdu } = await supabase
    .from("educations")
    .select("institution, degree")
    .eq("user_id", user.id);
  const seenEdu = new Set(
    (existingEdu ?? []).map((e) => e.institution.toLowerCase()),
  );
  let education = 0;
  for (const e of parsed.education) {
    const startYear = e.start ? Number(e.start.slice(0, 4)) : NaN;
    if (
      !e.school ||
      e.school.length < 2 ||
      !e.degree ||
      e.degree.length < 2 ||
      !(startYear >= 1950 && startYear <= 2100) ||
      seenEdu.has(e.school.toLowerCase())
    )
      continue;
    const { error } = await supabase.from("educations").insert({
      user_id: user.id,
      institution: e.school.slice(0, 160),
      degree: e.degree.slice(0, 160),
      start_year: startYear,
      end_year:
        e.end && Number(e.end.slice(0, 4)) >= startYear
          ? Number(e.end.slice(0, 4))
          : null,
    });
    if (!error) education++;
  }

  await supabase
    .from("cv_analyses")
    .update({ applied_at: new Date().toISOString() })
    .eq("id", analysisId);
  revalidatePath("/passport");
  revalidatePath("/assistant/cv");
  return ok({ skills, experiences, education });
}

export async function deleteCvAnalysis(
  id: string,
): Promise<ActionResult<null>> {
  if (!uuid.safeParse(id).success) return fail("invalid_input", "Invalid id");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("cv_analyses")
    .delete()
    .eq("id", id);
  if (error) return mapDbError(error);
  revalidatePath("/assistant/cv");
  return ok(null);
}

// ------------------------------------------------------------------ learning path narrative
export async function pathCoaching(
  input: unknown,
): Promise<ActionResult<{ text: string }>> {
  const parsed = z
    .object({
      jobId: z.uuid().optional(),
      role: z.string().trim().min(2).max(80).optional(),
    })
    .refine((v) => v.jobId || v.role)
    .safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid target");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const language = await currentLang();
  const gap = await computeSkillGap(
    ctx.supabase,
    ctx.user.id,
    parsed.data.jobId
      ? { jobId: parsed.data.jobId }
      : { role: parsed.data.role! },
  );
  if (!gap) return fail("not_found", "Target not found");
  const pick = (n: { en: string; fr: string }) => n[language];
  const p = pathNarrativePrompt({
    language,
    target: gap.target.label,
    have: gap.matched.map((s) => pick(s.name)),
    missing: [...gap.missing, ...gap.partial].map((s) => pick(s.name)),
    courses: gap.path.map((c) => ({ title: c.title, weeks: c.weeks })),
  });
  const res = await runText({
    userId: ctx.user.id,
    feature: "path",
    system: p.system,
    prompt: p.prompt,
  });
  if (!res.ok) return aiFail(res);
  return ok({ text: res.data });
}

// ------------------------------------------------------------------ interview coach
const startSchema = z
  .object({
    jobId: z.uuid().optional(),
    role: z.string().trim().min(2).max(140).optional(),
    language: lang,
    count: z.number().int().min(3).max(10).default(6),
  })
  .refine((v) => v.jobId || v.role);

export async function startInterview(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = startSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid input");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  let role = parsed.data.role ?? "";
  let jobText: string | null = null;
  if (parsed.data.jobId) {
    const { data: job } = await ctx.supabase
      .from("jobs")
      .select("title, description, requirements")
      .eq("id", parsed.data.jobId)
      .eq("status", "published")
      .maybeSingle();
    if (!job) return fail("not_found", "Job not found");
    role = job.title;
    jobText = scrubPii(`${job.description}\n${job.requirements}`).slice(
      0,
      2500,
    );
  }
  const p = coachQuestionsPrompt({
    role,
    jobText,
    count: parsed.data.count,
    language: parsed.data.language,
  });
  const res = await runObject({
    userId: ctx.user.id,
    feature: "coach",
    system: p.system,
    prompt: p.prompt,
    schema: interviewQuestionsSchema,
  });
  if (!res.ok) return aiFail(res);
  const { data, error } = await ctx.supabase
    .from("ai_interviews")
    .insert({
      user_id: ctx.user.id,
      job_id: parsed.data.jobId ?? null,
      target_role: role.slice(0, 140),
      language: parsed.data.language,
      questions: res.data.questions.slice(0, parsed.data.count) as never,
    })
    .select("id")
    .single();
  if (error) return mapDbError(error);
  revalidatePath("/assistant/coach");
  return ok({ id: data.id });
}

export type StoredAnswer = {
  index: number;
  answer: string;
  feedback: AnswerFeedback;
};

export async function answerInterview(
  input: unknown,
): Promise<ActionResult<{ feedback: AnswerFeedback }>> {
  const parsed = z
    .object({
      id: z.uuid(),
      index: z.number().int().min(0).max(9),
      answer: z.string().trim().min(10).max(3000),
    })
    .safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Write a longer answer");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data: iv } = await ctx.supabase
    .from("ai_interviews")
    .select("id, target_role, language, questions, answers, status")
    .eq("id", parsed.data.id)
    .maybeSingle();
  if (!iv) return fail("not_found", "Session not found");
  if (iv.status !== "in_progress")
    return fail("invalid_state", "Session finished");
  const questions = iv.questions as unknown as { text: string; kind: string }[];
  const q = questions[parsed.data.index];
  if (!q) return fail("invalid_input", "Unknown question");
  const answers = iv.answers as unknown as StoredAnswer[];
  if (answers.some((a) => a.index === parsed.data.index))
    return fail("conflict", "Already answered");
  const p = coachFeedbackPrompt({
    role: iv.target_role,
    question: q.text,
    answer: scrubPii(parsed.data.answer),
    kind: q.kind,
    language: iv.language as "en" | "fr",
  });
  const res = await runObject({
    userId: ctx.user.id,
    feature: "coach",
    system: p.system,
    prompt: p.prompt,
    schema: answerFeedbackSchema,
  });
  if (!res.ok) return aiFail(res);
  const next = [
    ...answers,
    {
      index: parsed.data.index,
      answer: parsed.data.answer,
      feedback: res.data,
    },
  ];
  const { error } = await ctx.supabase
    .from("ai_interviews")
    .update({ answers: next as never, updated_at: new Date().toISOString() })
    .eq("id", iv.id);
  if (error) return mapDbError(error);
  revalidatePath(`/assistant/coach/${iv.id}`);
  return ok({ feedback: res.data });
}

export async function finishInterview(id: string): Promise<ActionResult<null>> {
  if (!uuid.safeParse(id).success) return fail("invalid_input", "Invalid id");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data: iv } = await ctx.supabase
    .from("ai_interviews")
    .select("id, target_role, language, questions, answers, status")
    .eq("id", id)
    .maybeSingle();
  if (!iv) return fail("not_found", "Session not found");
  if (iv.status === "done") return ok(null);
  const questions = iv.questions as unknown as { text: string }[];
  const answers = iv.answers as unknown as StoredAnswer[];
  if (answers.length === 0)
    return fail("empty_submission", "Answer at least one question");
  const p = coachSummaryPrompt({
    role: iv.target_role,
    language: iv.language as "en" | "fr",
    items: answers.map((a) => ({
      question: questions[a.index]?.text ?? "",
      answer: scrubPii(a.answer).slice(0, 800),
      feedback: [...a.feedback.strengths, ...a.feedback.improvements]
        .join(" ")
        .slice(0, 600),
    })),
  });
  const res = await runObject({
    userId: ctx.user.id,
    feature: "coach",
    system: p.system,
    prompt: p.prompt,
    schema: interviewSummarySchema,
  });
  if (!res.ok) return aiFail(res);
  const { error } = await ctx.supabase
    .from("ai_interviews")
    .update({
      summary: res.data as never,
      status: "done",
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) return mapDbError(error);
  revalidatePath(`/assistant/coach/${id}`);
  return ok(null);
}

export async function deleteInterview(id: string): Promise<ActionResult<null>> {
  if (!uuid.safeParse(id).success) return fail("invalid_input", "Invalid id");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("ai_interviews")
    .delete()
    .eq("id", id);
  if (error) return mapDbError(error);
  revalidatePath("/assistant/coach");
  return ok(null);
}

// ------------------------------------------------------------------ cover letter
export async function draftCoverLetterAction(
  input: unknown,
): Promise<ActionResult<{ text: string }>> {
  const parsed = z.object({ jobId: z.uuid(), language: lang }).safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid job");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { supabase, user } = ctx;
  const { data } = await supabase.rpc("get_public_job", {
    p_id: parsed.data.jobId,
  });
  const res = data as unknown as {
    job: { title: string; description: string; status: string };
    org: { name: string };
  } | null;
  if (!res || res.job.status !== "published")
    return fail("not_found", "Job not found");
  const [p, s, e] = await Promise.all([
    supabase
      .from("profiles")
      .select("headline, city")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("user_skills")
      .select("level, skills(name)")
      .eq("user_id", user.id)
      .order("level", { ascending: false })
      .limit(12),
    supabase
      .from("experiences")
      .select("title, company")
      .eq("user_id", user.id)
      .order("start_date", { ascending: false })
      .limit(4),
  ]);
  const prompt = letterPrompt({
    language: parsed.data.language,
    jobTitle: res.job.title,
    company: res.org?.name ?? "",
    jobText: scrubPii(res.job.description),
    candidate: {
      headline: p.data?.headline ?? null,
      city: p.data?.city ?? null,
      skills: (s.data ?? [])
        .map(
          (x) =>
            (x.skills as unknown as { name: { en: string; fr: string } } | null)
              ?.name?.[parsed.data.language],
        )
        .filter((x): x is string => Boolean(x)),
      experiences: (e.data ?? []).map((x) =>
        [x.title, x.company].filter(Boolean).join(" — "),
      ),
    },
  });
  const out = await runText({
    userId: user.id,
    feature: "letter",
    kind: "chat",
    system: prompt.system,
    prompt: prompt.prompt,
  });
  if (!out.ok) return aiFail(out);
  return ok({ text: out.data.trim().slice(0, 4000) });
}

// ------------------------------------------------------------------ conversations
export async function deleteConversation(
  id: string,
): Promise<ActionResult<null>> {
  if (!uuid.safeParse(id).success) return fail("invalid_input", "Invalid id");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase
    .from("ai_conversations")
    .delete()
    .eq("id", id);
  if (error) return mapDbError(error);
  revalidatePath("/assistant");
  return ok(null);
}
