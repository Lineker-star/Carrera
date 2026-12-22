import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tool } from "ai";
import { z } from "zod";
import type { Database } from "@/types/database.types";
import { embedQuery, toVectorLiteral } from "./embeddings";
import { scrubPii } from "./pii";
import { computeSkillGap } from "./skill-gap";

type Db = SupabaseClient<Database>;

const MIN_SALARY_SAMPLES = 5;

function money(
  min: number | null,
  max: number | null,
  currency: string,
  visible: boolean,
) {
  if (!visible || (min == null && max == null)) return null;
  return { min, max, currency };
}

function median(values: number[]) {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

/**
 * Tools run as the signed-in user (RLS applies). Jobs and courses can only reach the model
 * through these tools, which is what keeps the assistant from inventing listings.
 */
export function createTools(supabase: Db, userId: string) {
  const targetSchema = z
    .object({
      jobId: z.uuid().optional().describe("Id of a job returned by searchJobs"),
      role: z
        .string()
        .trim()
        .min(2)
        .max(80)
        .optional()
        .describe("A role title such as 'welder' or 'accountant'"),
    })
    .refine((v) => v.jobId || v.role, "jobId or role is required");

  return {
    searchJobs: tool({
      description:
        "Search open jobs on Carreraa. Returns real listings only (id, title, employer, city, salary when public). Always use this before mentioning any job.",
      inputSchema: z.object({
        query: z.string().trim().max(80).default(""),
        city: z.string().trim().max(60).optional(),
        type: z
          .enum([
            "full_time",
            "part_time",
            "internship",
            "apprenticeship",
            "contract",
            "freelance",
            "volunteer",
          ])
          .optional(),
        limit: z.number().int().min(1).max(8).default(5),
      }),
      execute: async ({ query, city, type, limit }) => {
        const filters: Record<string, unknown> = {};
        if (city) filters.city = city;
        if (type) filters.types = [type];
        const { data } = await supabase.rpc("search_jobs", {
          p_query: query || undefined,
          p_filters: filters as never,
          p_sort: query ? "relevance" : "new",
          p_limit: limit,
          p_offset: 0,
        });
        const rows = (data ?? []).map((j) => ({
          id: j.id,
          title: j.title,
          employer: j.org_name,
          verifiedEmployer: j.org_verified,
          city: j.city,
          type: j.type,
          workplace: j.workplace,
          salary: money(
            j.salary_min_minor,
            j.salary_max_minor,
            j.currency,
            j.salary_visible,
          ),
          matchScore: j.match_score,
          url: `/j/${j.id}`,
        }));
        // semantic top-up (only when embeddings are configured and the keyword search is thin)
        if (rows.length < limit && query) {
          const vec = await embedQuery(query).catch(() => null);
          if (vec) {
            const sem = await supabase.rpc("semantic_jobs", {
              p_embedding: toVectorLiteral(vec),
              p_limit: limit,
            });
            const have = new Set(rows.map((r) => r.id));
            const extra = (sem.data ?? [])
              .filter((s) => !have.has(s.id) && s.similarity > 0.55)
              .map((s) => s.id);
            if (extra.length) {
              const more = await supabase.rpc("jobs_by_ids", { p_ids: extra });
              for (const j of more.data ?? []) {
                if (rows.length >= limit) break;
                rows.push({
                  id: j.id,
                  title: j.title,
                  employer: j.org_name,
                  verifiedEmployer: j.org_verified,
                  city: j.city,
                  type: j.type,
                  workplace: j.workplace,
                  salary: money(
                    j.salary_min_minor,
                    j.salary_max_minor,
                    j.currency,
                    j.salary_visible,
                  ),
                  matchScore: j.match_score,
                  url: `/j/${j.id}`,
                });
              }
            }
          }
        }
        return { count: rows.length, jobs: rows };
      },
    }),

    getJobDetails: tool({
      description:
        "Get details of one job by id (from searchJobs). Returns an error if the job does not exist or is not open.",
      inputSchema: z.object({ jobId: z.uuid() }),
      execute: async ({ jobId }) => {
        const { data } = await supabase.rpc("get_public_job", { p_id: jobId });
        const res = data as unknown as {
          job: Record<string, unknown> & { status: string };
          org: { name: string };
          skills: {
            required: boolean;
            min_level: number;
            skills: { name: { en: string; fr: string } };
          }[];
        } | null;
        if (!res || res.job.status !== "published")
          return { found: false as const };
        const j = res.job as unknown as Record<string, never>;
        return {
          found: true as const,
          id: jobId,
          title: j.title,
          employer: res.org?.name,
          city: j.city,
          type: j.type,
          workplace: j.workplace,
          experienceLevel: j.experience_level,
          description: String(j.description ?? "").slice(0, 1200),
          requirements: String(j.requirements ?? "").slice(0, 600),
          skills: (res.skills ?? []).map((s) => ({
            name: s.skills?.name,
            required: s.required,
            minLevel: s.min_level,
          })),
          salary: money(
            j.salary_min_minor,
            j.salary_max_minor,
            j.currency,
            Boolean(j.salary_visible),
          ),
          url: `/j/${jobId}`,
        };
      },
    }),

    searchCourses: tool({
      description:
        "Search published Carreraa courses. Returns real courses only. Always use this before mentioning any course.",
      inputSchema: z.object({
        query: z.string().trim().min(1).max(80),
        limit: z.number().int().min(1).max(6).default(4),
      }),
      execute: async ({ query, limit }) => {
        const safe = query.replace(/[%,()]/g, " ");
        const { data } = await supabase
          .from("courses")
          .select(
            "id, slug, title, subtitle, level, language, est_minutes, price_minor, currency",
          )
          .eq("status", "published")
          .or(
            `title.ilike.%${safe}%,subtitle.ilike.%${safe}%,description.ilike.%${safe}%`,
          )
          .order("enrollment_count", { ascending: false })
          .limit(limit);
        let rows = data ?? [];
        if (rows.length < limit) {
          const vec = await embedQuery(query).catch(() => null);
          if (vec) {
            const sem = await supabase.rpc("semantic_courses", {
              p_embedding: toVectorLiteral(vec),
              p_limit: limit,
            });
            const have = new Set(rows.map((r) => r.id));
            const extra = (sem.data ?? [])
              .filter((s) => !have.has(s.id) && s.similarity > 0.55)
              .map((s) => s.id);
            if (extra.length) {
              const more = await supabase
                .from("courses")
                .select(
                  "id, slug, title, subtitle, level, language, est_minutes, price_minor, currency",
                )
                .in("id", extra)
                .eq("status", "published");
              rows = [...rows, ...(more.data ?? [])].slice(0, limit);
            }
          }
        }
        return {
          count: rows.length,
          courses: rows.map((c) => ({
            slug: c.slug,
            title: c.title,
            subtitle: c.subtitle,
            level: c.level,
            language: c.language,
            hours: c.est_minutes ? Math.round(c.est_minutes / 60) : null,
            free: c.price_minor === 0,
            url: `/courses/${c.slug}`,
          })),
        };
      },
    }),

    getMyPassport: tool({
      description:
        "The signed-in user's own skills, headline, city and recent roles. Contains no contact details.",
      inputSchema: z.object({}),
      execute: async () => {
        const [p, s, e, c] = await Promise.all([
          supabase
            .from("profiles")
            .select("headline, city, region, goals")
            .eq("id", userId)
            .maybeSingle(),
          supabase
            .from("user_skills")
            .select("level, skills(name)")
            .eq("user_id", userId)
            .order("level", { ascending: false })
            .limit(30),
          supabase
            .from("experiences")
            .select("title, company, start_date, end_date")
            .eq("user_id", userId)
            .order("start_date", { ascending: false })
            .limit(5),
          supabase
            .from("credentials")
            .select("id", { count: "exact", head: true })
            .eq("user_id", userId),
        ]);
        return {
          headline: p.data?.headline ?? null,
          city: p.data?.city ?? null,
          skills: (s.data ?? []).map((x) => ({
            name: (
              x.skills as unknown as { name: { en: string; fr: string } } | null
            )?.name,
            level: x.level,
          })),
          experiences: (e.data ?? []).map((x) => ({
            title: x.title,
            company: x.company,
            from: x.start_date,
            to: x.end_date,
          })),
          credentialCount: c.count ?? 0,
        };
      },
    }),

    computeSkillGap: tool({
      description:
        "Compare the user's skills with a job (jobId) or a role title and list matched, partial and missing skills with a readiness score.",
      inputSchema: targetSchema,
      execute: async (t) => {
        const gap = await computeSkillGap(
          supabase,
          userId,
          t.jobId ? { jobId: t.jobId } : { role: t.role! },
        );
        if (!gap) return { found: false as const };
        const slim = (a: typeof gap.matched) =>
          a.map((s) => ({
            name: s.name,
            required: s.required,
            minLevel: s.minLevel,
            have: s.have,
          }));
        return {
          found: true as const,
          target: gap.target.label,
          readiness: gap.readiness,
          matched: slim(gap.matched),
          partial: slim(gap.partial),
          missing: slim(gap.missing),
        };
      },
    }),

    buildLearningPath: tool({
      description:
        "Ordered Carreraa courses that close the user's skill gap for a job or role, with estimated weeks. Only real published courses.",
      inputSchema: targetSchema,
      execute: async (t) => {
        const gap = await computeSkillGap(
          supabase,
          userId,
          t.jobId ? { jobId: t.jobId } : { role: t.role! },
        );
        if (!gap) return { found: false as const };
        return {
          found: true as const,
          target: gap.target.label,
          readiness: gap.readiness,
          totalWeeks: gap.path.reduce((a, c) => a + c.weeks, 0),
          courses: gap.path.map((c) => ({
            slug: c.slug,
            title: c.title,
            weeks: c.weeks,
            url: `/courses/${c.slug}`,
          })),
          skillsWithoutCourse: gap.uncovered.map((s) => s.name),
        };
      },
    }),

    draftCoverLetter: tool({
      description:
        "Gather the verified facts needed to write a cover letter for one job (job text plus the user's own skills and roles). After this tool returns, write the letter using ONLY these facts.",
      inputSchema: z.object({ jobId: z.uuid() }),
      execute: async ({ jobId }) => {
        const { data } = await supabase.rpc("get_public_job", { p_id: jobId });
        const res = data as unknown as {
          job: { title: string; description: string; status: string };
          org: { name: string };
        } | null;
        if (!res || res.job.status !== "published")
          return { found: false as const };
        const [p, s, e] = await Promise.all([
          supabase
            .from("profiles")
            .select("headline, city")
            .eq("id", userId)
            .maybeSingle(),
          supabase
            .from("user_skills")
            .select("level, skills(name)")
            .eq("user_id", userId)
            .order("level", { ascending: false })
            .limit(12),
          supabase
            .from("experiences")
            .select("title, company")
            .eq("user_id", userId)
            .order("start_date", { ascending: false })
            .limit(4),
        ]);
        return {
          found: true as const,
          job: {
            title: res.job.title,
            employer: res.org?.name,
            description: scrubPii(res.job.description).slice(0, 1500),
          },
          candidate: {
            headline: p.data?.headline ?? null,
            city: p.data?.city ?? null,
            skills: (s.data ?? [])
              .map(
                (x) =>
                  (x.skills as unknown as { name: { en: string } } | null)?.name
                    ?.en,
              )
              .filter(Boolean),
            experiences: (e.data ?? []).map((x) =>
              [x.title, x.company].filter(Boolean).join(" at "),
            ),
          },
        };
      },
    }),

    saveJob: tool({
      description: "Save a job (from searchJobs) to the user's saved jobs.",
      inputSchema: z.object({ jobId: z.uuid() }),
      execute: async ({ jobId }) => {
        const { data: job } = await supabase
          .from("jobs")
          .select("id")
          .eq("id", jobId)
          .eq("status", "published")
          .maybeSingle();
        if (!job) return { saved: false as const, reason: "not_found" };
        const { error } = await supabase
          .from("saved_jobs")
          .upsert(
            { user_id: userId, job_id: jobId },
            { onConflict: "user_id,job_id", ignoreDuplicates: true },
          );
        return error
          ? { saved: false as const, reason: "error" }
          : { saved: true as const };
      },
    }),

    estimateSalaryRange: tool({
      description:
        "Salary range for a role from Carreraa job postings that publish salaries (XAF per month). Reports not enough data below the minimum sample size.",
      inputSchema: z.object({
        role: z.string().trim().min(2).max(80),
        city: z.string().trim().max(60).optional(),
      }),
      execute: async ({ role, city }) => {
        const filters: Record<string, unknown> = {};
        if (city) filters.city = city;
        const { data: ids } = await supabase.rpc("search_jobs", {
          p_query: role,
          p_filters: filters as never,
          p_sort: "relevance",
          p_limit: 25,
          p_offset: 0,
        });
        const jobIds = (ids ?? []).map((j) => j.id);
        if (jobIds.length === 0)
          return { enoughData: false as const, samples: 0 };
        const { data } = await supabase
          .from("jobs")
          .select(
            "salary_min_minor, salary_max_minor, salary_period, salary_visible, currency",
          )
          .in("id", jobIds)
          .eq("salary_visible", true)
          .eq("salary_period", "month")
          .eq("currency", "XAF");
        const mins = (data ?? [])
          .map((r) => r.salary_min_minor)
          .filter((v): v is number => v != null);
        const maxs = (data ?? [])
          .map((r) => r.salary_max_minor)
          .filter((v): v is number => v != null);
        const samples = Math.max(mins.length, maxs.length);
        if (samples < MIN_SALARY_SAMPLES)
          return { enoughData: false as const, samples };
        return {
          enoughData: true as const,
          samples,
          currency: "XAF",
          period: "month",
          medianMin: mins.length ? median(mins) : null,
          medianMax: maxs.length ? median(maxs) : null,
        };
      },
    }),
  };
}
