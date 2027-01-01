import { z } from "zod";

export const JOB_TYPES = [
  "full_time",
  "part_time",
  "internship",
  "apprenticeship",
  "contract",
  "freelance",
  "volunteer",
] as const;
export const WORKPLACES = ["onsite", "hybrid", "remote"] as const;
export const EXPERIENCE_LEVELS = [
  "entry",
  "junior",
  "mid",
  "senior",
  "lead",
] as const;
export const EDUCATION_LEVELS = [
  "none",
  "secondary",
  "vocational",
  "bachelor",
  "master",
  "phd",
] as const;
export const SALARY_PERIODS = ["month", "year", "hour", "project"] as const;
export const APPLICATION_STATUSES = [
  "applied",
  "screening",
  "interview",
  "offer",
  "hired",
  "rejected",
  "withdrawn",
] as const;
export const PIPELINE = [
  "applied",
  "screening",
  "interview",
  "offer",
  "hired",
  "rejected",
] as const;
export const REPORT_REASONS = [
  "scam",
  "payment_request",
  "discrimination",
  "spam",
  "inappropriate",
  "other",
] as const;
export const REJECT_TEMPLATES = [
  "generic",
  "position_filled",
  "profile_mismatch",
] as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));
const optionalInt = z
  .union([z.string(), z.number()])
  .transform((v) => (v === "" || v === null ? null : Number(v)))
  .pipe(z.number().int().min(0).max(1_000_000_000).nullable());

export const screeningQuestionSchema = z.object({
  id: z.string().min(1).max(12),
  text: z.string().trim().min(3).max(300),
  kind: z.enum(["text", "yesno"]),
  required: z.boolean(),
});
export type ScreeningQuestion = z.infer<typeof screeningQuestionSchema>;

export const jobSchema = z
  .object({
    title: z.string().trim().min(3).max(140),
    description: z.string().trim().max(12000),
    responsibilities: z.string().trim().max(6000),
    requirements: z.string().trim().max(6000),
    type: z.enum(JOB_TYPES),
    workplace: z.enum(WORKPLACES),
    region: optionalText(80),
    city: optionalText(80),
    salary_min_minor: optionalInt,
    salary_max_minor: optionalInt,
    salary_period: z.enum(SALARY_PERIODS),
    salary_visible: z.boolean(),
    experience_level: z
      .string()
      .transform((v) => (v === "" ? null : v))
      .pipe(z.enum(EXPERIENCE_LEVELS).nullable()),
    education_level: z
      .string()
      .transform((v) => (v === "" ? null : v))
      .pipe(z.enum(EDUCATION_LEVELS).nullable()),
    openings: z.coerce.number().int().min(1).max(500),
    apply_method: z.enum(["platform", "external_url", "email"]),
    apply_url: optionalText(300),
    screening_questions: z.array(screeningQuestionSchema).max(8),
    expires_days: z.coerce.number().int().min(1).max(90),
  })
  .superRefine((v, ctx) => {
    if (
      v.salary_min_minor !== null &&
      v.salary_max_minor !== null &&
      v.salary_max_minor < v.salary_min_minor
    )
      ctx.addIssue({
        code: "custom",
        path: ["salary_max_minor"],
        message: "invalid_input",
      });
    if (
      v.apply_method === "external_url" &&
      !(v.apply_url && /^https:\/\/\S+$/i.test(v.apply_url))
    )
      ctx.addIssue({
        code: "custom",
        path: ["apply_url"],
        message: "invalid_website",
      });
    if (
      v.apply_method === "email" &&
      !(v.apply_url && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.apply_url))
    )
      ctx.addIssue({
        code: "custom",
        path: ["apply_url"],
        message: "invalid_email",
      });
  });
export type JobInput = z.input<typeof jobSchema>;

export const jobSkillsSchema = z
  .array(
    z.object({
      skillId: z.uuid(),
      required: z.boolean(),
      minLevel: z.number().int().min(1).max(5),
    }),
  )
  .max(15);

export const applySchema = z.object({
  jobId: z.uuid(),
  cover: z.string().trim().max(4000).optional(),
  documentId: z.uuid().nullable().optional(),
  answers: z
    .array(z.object({ id: z.string().max(12), answer: z.string().max(1000) }))
    .max(8),
});

export const interviewSchema = z.object({
  applicationId: z.uuid(),
  at: z.string().min(10),
  duration: z.coerce.number().int().min(10).max(480),
  mode: z.enum(["video", "phone", "onsite"]),
  location: z.string().trim().max(300).optional(),
  interviewers: z.array(z.uuid()).max(10),
});

export const reportSchema = z.object({
  type: z.enum(["job", "course", "org", "user"]),
  id: z.uuid(),
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(2000).optional(),
});

export const alertSchema = z.object({
  name: z.string().trim().min(2).max(80),
  query: z.string().trim().max(120).optional(),
  filters: z.record(z.string(), z.unknown()),
  frequency: z.enum(["instant", "daily", "weekly"]),
});

/** URL search params -> RPC filters. Unknown/invalid values are dropped. */
export type JobSearchParams = {
  q?: string;
  types?: string[];
  workplaces?: string[];
  city?: string;
  region?: string;
  experience?: string;
  salary_min?: string;
  verified_only?: boolean;
  posted_days?: string;
  skill_ids?: string[];
  sort?: string;
  page?: number;
};
export const JOB_SORTS = ["new", "relevance", "match", "salary"] as const;
export const JOB_PAGE_SIZE = 12;

function list(v: string | string[] | undefined): string[] {
  if (!v) return [];
  return (Array.isArray(v) ? v : v.split(","))
    .map((x) => x.trim())
    .filter(Boolean);
}
export function parseJobSearch(
  sp: Record<string, string | string[] | undefined>,
): JobSearchParams {
  const one = (k: string) =>
    typeof sp[k] === "string" ? (sp[k] as string).trim() : undefined;
  const types = list(sp.types).filter((t) =>
    (JOB_TYPES as readonly string[]).includes(t),
  );
  const workplaces = list(sp.workplaces).filter((t) =>
    (WORKPLACES as readonly string[]).includes(t),
  );
  const skill_ids = list(sp.skill_ids).filter(
    (t) => z.uuid().safeParse(t).success,
  );
  const sort = one("sort");
  const exp = one("experience");
  const salary = one("salary_min");
  const days = one("posted_days");
  return {
    q: one("q")?.slice(0, 120) || undefined,
    types: types.length ? types : undefined,
    workplaces: workplaces.length ? workplaces : undefined,
    city: one("city")?.slice(0, 80) || undefined,
    region: one("region")?.slice(0, 80) || undefined,
    experience:
      exp && (EXPERIENCE_LEVELS as readonly string[]).includes(exp)
        ? exp
        : undefined,
    salary_min: salary && /^\d{1,9}$/.test(salary) ? salary : undefined,
    verified_only: one("verified_only") === "1" ? true : undefined,
    posted_days: days && ["1", "7", "30"].includes(days) ? days : undefined,
    skill_ids: skill_ids.length ? skill_ids : undefined,
    sort:
      sort && (JOB_SORTS as readonly string[]).includes(sort)
        ? sort
        : undefined,
    page: Math.max(1, Math.min(200, Number(one("page")) || 1)),
  };
}
export function toRpcFilters(p: JobSearchParams): Record<string, unknown> {
  const f: Record<string, unknown> = {};
  if (p.types) f.types = p.types;
  if (p.workplaces) f.workplaces = p.workplaces;
  if (p.city) f.city = p.city;
  if (p.region) f.region = p.region;
  if (p.experience) f.experience = p.experience;
  if (p.salary_min) f.salary_min = p.salary_min;
  if (p.verified_only) f.verified_only = true;
  if (p.posted_days) f.posted_days = p.posted_days;
  if (p.skill_ids) f.skill_ids = p.skill_ids;
  return f;
}

/** Address of the job search page for these parameters; the first page carries no number. */
export function jobSearchHref(p: JobSearchParams): string {
  const u = new URLSearchParams();
  if (p.q) u.set("q", p.q);
  p.types?.forEach((x) => u.append("types", x));
  p.workplaces?.forEach((x) => u.append("workplaces", x));
  p.skill_ids?.forEach((x) => u.append("skill_ids", x));
  for (const k of [
    "city",
    "region",
    "experience",
    "salary_min",
    "posted_days",
    "sort",
  ] as const)
    if (p[k]) u.set(k, p[k]);
  if (p.verified_only) u.set("verified_only", "1");
  if (p.page && p.page > 1) u.set("page", String(p.page));
  const s = u.toString();
  return s ? `/jobs?${s}` : "/jobs";
}

export type ActiveFilter = {
  kind:
    | "types"
    | "workplaces"
    | "city"
    | "region"
    | "experience"
    | "salary_min"
    | "posted_days"
    | "verified_only";
  value: string;
  /** The same search without this filter, from its first page. */
  without: string;
};

/** Filters in use, one entry per chip. The keyword and the sort order are not filters. */
export function activeFilters(sp: JobSearchParams): ActiveFilter[] {
  const p = { ...sp, page: 1 };
  const out: ActiveFilter[] = [];
  for (const kind of ["types", "workplaces"] as const)
    for (const value of p[kind] ?? [])
      out.push({
        kind,
        value,
        without: jobSearchHref({
          ...p,
          [kind]: p[kind]?.filter((x) => x !== value),
        }),
      });
  for (const kind of [
    "city",
    "region",
    "experience",
    "salary_min",
    "posted_days",
  ] as const) {
    const value = p[kind];
    if (value)
      out.push({
        kind,
        value,
        without: jobSearchHref({ ...p, [kind]: undefined }),
      });
  }
  if (p.verified_only)
    out.push({
      kind: "verified_only",
      value: "1",
      without: jobSearchHref({ ...p, verified_only: undefined }),
    });
  return out;
}

/** Interview start as an ICS instant (UTC). */
export function icsDate(d: Date): string {
  return d
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}
function esc(s: string) {
  return s
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}
export function buildIcs(e: {
  uid: string;
  start: Date;
  minutes: number;
  title: string;
  description: string;
  location: string | null;
}): string {
  const end = new Date(e.start.getTime() + e.minutes * 60_000);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Carreraa//Interviews//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${e.uid}@carrera`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(e.start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${esc(e.title)}`,
    `DESCRIPTION:${esc(e.description)}`,
    ...(e.location ? [`LOCATION:${esc(e.location)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
