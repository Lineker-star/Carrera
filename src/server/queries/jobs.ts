import "server-only";
import { createAdminClient } from "../admin/client";
import { createClient } from "../supabase/server";
import type { ExportedApplicant } from "@/features/jobs/applicants-csv";
import {
  JOB_PAGE_SIZE,
  toRpcFilters,
  type JobSearchParams,
  type ScreeningQuestion,
} from "@/features/jobs/schemas";

export type Localized = { en: string; fr: string };
export type MatchInfo = {
  score: number;
  matched: { name: Localized; required: boolean }[];
  partial: {
    name: Localized;
    required: boolean;
    have: number;
    min_level: number;
  }[];
  missing: { name: Localized; required: boolean; min_level: number }[];
  total: number;
};

export async function searchJobs(p: JobSearchParams) {
  const supabase = await createClient();
  const page = p.page ?? 1;
  const { data, error } = await supabase.rpc("search_jobs", {
    p_query: p.q ?? "",
    p_filters: toRpcFilters(p) as never,
    p_sort: p.sort ?? (p.q ? "relevance" : "new"),
    p_limit: JOB_PAGE_SIZE,
    p_offset: (page - 1) * JOB_PAGE_SIZE,
  });
  if (error) throw new Error(`search_jobs failed: ${error.message}`);
  const base = data ?? [];
  const { data: matches } =
    base.length > 0
      ? await supabase.rpc("my_job_matches", { p_ids: base.map((r) => r.id) })
      : { data: [] };
  const byId = new Map((matches ?? []).map((m) => [m.job_id, m]));
  const rows = base.map((r) => {
    const m = byId.get(r.id);
    return {
      ...r,
      match: m
        ? {
            score: m.score,
            matched: m.matched,
            partial: m.partial,
            missing: m.missing,
            total: m.total,
            semantic: m.semantic,
          }
        : null,
    };
  });
  return {
    rows,
    total: Number(rows[0]?.total ?? 0),
    page,
    pages: Math.max(1, Math.ceil(Number(rows[0]?.total ?? 0) / JOB_PAGE_SIZE)),
  };
}

export type PublicJob = {
  job: {
    id: string;
    org_id: string;
    title: string;
    description: string;
    responsibilities: string;
    requirements: string;
    type: string;
    workplace: string;
    country_code: string;
    region: string | null;
    city: string | null;
    salary_min_minor: number | null;
    salary_max_minor: number | null;
    currency: string;
    salary_period: string;
    salary_visible: boolean;
    experience_level: string | null;
    education_level: string | null;
    openings: number;
    apply_method: "platform" | "external_url" | "email";
    apply_url: string | null;
    screening_questions: ScreeningQuestion[];
    status: string;
    review_notes: string | null;
    expires_at: string | null;
    published_at: string | null;
    created_at: string;
    risk_score?: number;
    risk_flags?: string[];
  };
  org: {
    id: string;
    name: string;
    slug: string;
    verified: boolean;
    city: string | null;
    website: string | null;
    industry: string | null;
    size_range: string | null;
  };
  skills: {
    id: string;
    name: Localized;
    required: boolean;
    min_level: number;
  }[];
  match: MatchInfo | null;
  saved: boolean;
  application: { id: string; status: string } | null;
  can_manage: boolean;
  member: boolean;
};

export async function getPublicJob(id: string): Promise<PublicJob | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_public_job", { p_id: id });
  return (data as unknown as PublicJob | null) ?? null;
}

export async function bumpJobView(id: string) {
  const supabase = await createClient();
  await supabase.rpc("bump_job_view", { p_job: id });
}

export async function listMySavedJobs() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_saved_jobs");
  return data ?? [];
}

export async function listMyAlerts(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("job_alerts")
    .select(
      "id, name, query, filters, frequency, active, last_sent_at, created_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export async function listMyApplications() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_applications");
  return data ?? [];
}

export type MyApplication = {
  application: {
    id: string;
    status: string;
    cover_letter: string | null;
    answers: { id: string; question: string; answer: string }[];
    match_score: number | null;
    match_explanation: MatchInfo | null;
    created_at: string;
  };
  job: {
    id: string;
    title: string;
    status: string;
    city: string | null;
    type: string;
    org_name: string;
    org_verified: boolean;
  };
  events: {
    kind: string;
    from: string | null;
    to: string | null;
    body: string | null;
    created_at: string;
  }[];
  interviews: {
    id: string;
    scheduled_at: string;
    duration_min: number;
    mode: string;
    location: string | null;
    status: string;
  }[];
};
export async function getMyApplication(
  id: string,
): Promise<MyApplication | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_my_application", { p_id: id });
  return (data as unknown as MyApplication | null) ?? null;
}

export async function listMyDocuments(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("documents")
    .select("id, original_name, created_at")
    .eq("user_id", userId)
    .eq("kind", "cv")
    .order("created_at", { ascending: false });
  return data ?? [];
}

// ------------------------------------------------------------ employer side
export async function listOrgJobs(orgId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("jobs")
    .select(
      "id, title, status, type, city, application_count, view_count, published_at, expires_at, review_notes, created_at",
    )
    .eq("org_id", orgId)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export async function getJobForEdit(jobId: string) {
  const supabase = await createClient();
  const { data: job } = await supabase
    .from("jobs")
    .select(
      "id, org_id, posted_by, title, description, responsibilities, requirements, type, workplace, region, city, country_code, salary_min_minor, salary_max_minor, salary_period, salary_visible, currency, experience_level, education_level, openings, apply_method, apply_url, screening_questions, languages, status, review_notes, published_at, expires_at, view_count, application_count",
    )
    .eq("id", jobId)
    .maybeSingle();
  if (!job) return null;
  const { data: skills } = await supabase
    .from("job_skills")
    .select("required, min_level, skills(id, slug, name)")
    .eq("job_id", jobId);
  return { job, skills: skills ?? [] };
}

export type AtsRow = {
  id: string;
  status: string;
  applicant_id: string;
  full_name: string | null;
  headline: string | null;
  city: string | null;
  match_score: number | null;
  rating: number | null;
  created_at: string;
  updated_at: string;
  next_interview: string | null;
};
export async function listJobApplications(jobId: string): Promise<AtsRow[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("job_applications", { p_job: jobId });
  return (data ?? []) as unknown as AtsRow[];
}

/** Every applicant of a job for the CSV file, or null if the caller does not recruit for it. Logged by the RPC. */
export async function exportJobApplicants(
  jobId: string,
): Promise<ExportedApplicant[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("export_job_applicants", {
    p_job: jobId,
  });
  if (error) {
    if (error.code === "42501") return null;
    throw new Error(`export_job_applicants failed: ${error.message}`);
  }
  return (data ?? []) as unknown as ExportedApplicant[];
}

export type Candidate = {
  application: {
    id: string;
    job_id: string;
    status: string;
    cover_letter: string | null;
    answers: { id: string; question: string; answer: string }[];
    match_score: number | null;
    match_explanation: MatchInfo | null;
    created_at: string;
    document_id: string | null;
    document_name: string | null;
    rating: number | null;
  };
  profile: {
    id: string;
    full_name: string | null;
    headline: string | null;
    bio: string | null;
    city: string | null;
    region: string | null;
    phone: string | null;
    handle: string | null;
  };
  skills: {
    name: Localized;
    level: number;
    source: string;
    endorsements: number;
  }[];
  experiences: {
    title: string;
    company: string;
    start_date: string;
    end_date: string | null;
  }[];
  educations: {
    institution: string;
    degree: string;
    field: string | null;
    end_year: number | null;
  }[];
  credentials: {
    title: Localized;
    issuer: string;
    code: string;
    issued_at: string;
  }[];
  events: {
    id: string;
    kind: string;
    from: string | null;
    to: string | null;
    body: string | null;
    actor: string | null;
    created_at: string;
  }[];
  interviews: {
    id: string;
    scheduled_at: string;
    duration_min: number;
    mode: string;
    location: string | null;
    status: string;
  }[];
};
export async function getCandidate(appId: string): Promise<Candidate | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_candidate", { p_app: appId });
  return (data as unknown as Candidate | null) ?? null;
}

/** Signed URL for the applicant's CV — only after the RPC confirmed the caller recruits for that job. */
export async function candidateCvUrl(appId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data: path } = await supabase.rpc("application_document_path", {
    p_app: appId,
  });
  if (!path) return null;
  const { data } = await createAdminClient()
    .storage.from("documents")
    .createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}

export async function searchTalent(
  orgId: string,
  q: { query?: string; city?: string; skillIds?: string[]; page?: number },
) {
  const supabase = await createClient();
  const page = q.page ?? 1;
  const { data, error } = await supabase.rpc("search_talent", {
    p_org: orgId,
    p_query: q.query ?? "",
    p_skill_ids: q.skillIds?.length ? q.skillIds : (undefined as never),
    p_city: q.city ?? "",
    p_limit: JOB_PAGE_SIZE,
    p_offset: (page - 1) * JOB_PAGE_SIZE,
  });
  if (error) return { rows: [], total: 0, error: error.message };
  const rows = data ?? [];
  return {
    rows,
    total: Number(rows[0]?.total ?? 0),
    error: null as string | null,
  };
}

export async function matchCandidates(jobId: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("match_candidates_for_job", {
    p_job: jobId,
    p_limit: 10,
  });
  return data ?? [];
}

export async function listOrgPublishedJobs(orgId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("jobs")
    .select("id, title")
    .eq("org_id", orgId)
    .eq("status", "published")
    .order("title");
  return data ?? [];
}

// ---------------------------------------------------------------- staff/admin
export async function moderationQueue() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("moderation_queue");
  return data ?? [];
}
export async function openReports() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("open_reports");
  return data ?? [];
}

// ---------------------------------------------------------------- notifications
export async function listNotifications(userId: string, limit = 50) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, kind, title, body, link, read_at, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}
export async function countUnreadNotifications(userId: string) {
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("read_at", null);
  return count ?? 0;
}
