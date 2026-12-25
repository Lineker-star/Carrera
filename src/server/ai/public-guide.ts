import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createLooseAdminClient } from "../admin/loose";
import { serverEnv } from "../env";
import { searchCourses } from "../queries/academy";
import { searchPublicJobs } from "../queries/companies";
import { suggestPartnerCourses } from "../queries/partners";
import { aiConfigured } from "./provider";
import { aiRuntime } from "./runtime";

const STOP = new Set(
  "sign signup start started help account create want like make learn get the and for with that this what how can you are your want need find some have from about into les des une pour avec dans que qui est sur pas mon mes comment quel quelle veux peux voudrais cherche trouver faire".split(
    " ",
  ),
);

/** Search words from a free-text question. */
export function keywords(text: string): string[] {
  return [
    ...new Set(
      text
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 5 && !STOP.has(w)),
    ),
  ].slice(0, 6);
}

/** Real jobs and courses related to the question, as text for the model and as links for the fallback. */
export async function liveResults(question: string, locale: "en" | "fr") {
  const words = keywords(question);
  if (words.length === 0)
    return { text: "", jobs: [], courses: [], partner: [] };
  const q = words.join(" ");
  const [jobs, courses, partner] = await Promise.all([
    searchPublicJobs(q, 1)
      .then((r) => r.rows.slice(0, 4))
      .catch(() => []),
    searchCourses({ q })
      .then((r) => r.courses.slice(0, 4))
      .catch(() => []),
    suggestPartnerCourses(words, 3).catch(() => []),
  ]);
  const lines = [
    ...jobs.map(
      (j) =>
        `JOB: ${j.title} at ${j.org_name}${j.city ? ` (${j.city})` : ""} -> /j/${j.id}`,
    ),
    ...courses.map((c) => `COURSE: ${c.title} -> /courses/${c.slug}`),
    ...partner.map((p) => `ACADEXXA COURSE: ${p.title} -> ${p.url}`),
  ];
  void locale;
  return { text: lines.join("\n"), jobs, courses, partner };
}

async function visitorKey(): Promise<string> {
  const h = await headers();
  const ip =
    (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown";
  const salt =
    serverEnv().ANALYTICS_SALT ?? serverEnv().ADMIN_ACCESS_TOKEN ?? "carreraa";
  return createHash("sha256")
    .update(`${salt}|guide|${ip}`)
    .digest("hex")
    .slice(0, 40);
}

export type GuideGate =
  | { mode: "ai"; limit: number; used: number }
  | { mode: "kb"; reason: "unconfigured" | "limit" | "budget" | "disabled" };

/** Decides whether this visitor's question goes to the model or is answered from the knowledge base. */
export async function guideGate(): Promise<GuideGate> {
  const rt = await aiRuntime();
  if (!rt.publicBotEnabled) return { mode: "kb", reason: "disabled" };
  if (!(await aiConfigured())) return { mode: "kb", reason: "unconfigured" };
  const db = createLooseAdminClient();
  const month = await db.rpc("ai_month_cost_micro");
  const budget =
    (rt.budgetUsd ?? serverEnv().AI_MONTHLY_BUDGET_USD) * 1_000_000;
  if (!month.error && Number(month.data ?? 0) >= budget)
    return { mode: "kb", reason: "budget" };
  const { data, error } = await db.rpc("public_ai_consume", {
    p_key: await visitorKey(),
    p_limit: rt.publicDailyLimit,
  });
  if (error || !data) return { mode: "kb", reason: "unconfigured" };
  const r = data as { ok: boolean; used: number; limit: number };
  return r.ok
    ? { mode: "ai", limit: r.limit, used: r.used }
    : { mode: "kb", reason: "limit" };
}
