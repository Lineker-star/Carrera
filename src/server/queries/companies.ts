import "server-only";
import { createPublicClient } from "@/server/supabase/public";

export async function getPublicCompany(slug: string) {
  const db = createPublicClient();
  const { data: org } = await db
    .from("organizations")
    .select(
      "id, name, slug, description, website, city, industry, size_range, logo_path",
    )
    .eq("slug", slug)
    .eq("verification", "verified")
    .maybeSingle();
  if (!org) return null;
  const { data: jobs } = await db
    .from("jobs")
    .select(
      "id, title, type, workplace, city, published_at, salary_min_minor, salary_max_minor, salary_visible, currency, salary_period",
    )
    .eq("org_id", org.id)
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(50);
  return { org, jobs: jobs ?? [] };
}

const OPENINGS_PAGE = 12;

/** Public job board: anonymous search over published jobs (RLS + search_jobs as anon). */
export async function searchPublicJobs(
  q: string | undefined,
  page: number,
  city?: string,
) {
  const db = createPublicClient();
  const { data, error } = await db.rpc("search_jobs", {
    p_query: q ?? "",
    p_filters: (city ? { city } : {}) as never,
    p_sort: q ? "relevance" : "new",
    p_limit: OPENINGS_PAGE,
    p_offset: (page - 1) * OPENINGS_PAGE,
  });
  if (error) throw new Error(`search_jobs failed: ${error.message}`);
  const rows = data ?? [];
  return { rows, total: Number(rows[0]?.total ?? 0), pageSize: OPENINGS_PAGE };
}

/** Public directory of verified employers, optionally filtered by name. */
export async function listPublicCompanies(q?: string) {
  const db = createPublicClient();
  let query = db
    .from("organizations")
    .select("name, slug, city, industry, size_range, logo_path")
    .eq("verification", "verified")
    .order("name")
    .limit(100);
  if (q) query = query.ilike("name", `%${q.replace(/[%_,()]/g, " ")}%`);
  const { data } = await query;
  return data ?? [];
}

export type SalaryRow = {
  type: string;
  count: number;
  median: number;
  min: number;
  max: number;
};

const MIN_SAMPLES = 3;

/** Monthly salary ranges per job type from published jobs that show their pay (XAF only). */
export async function getSalaryInsights(): Promise<SalaryRow[]> {
  const db = createPublicClient();
  const { data } = await db
    .from("jobs")
    .select("type, salary_min_minor, salary_max_minor, salary_period")
    .eq("status", "published")
    .eq("salary_visible", true)
    .eq("currency", "XAF")
    .limit(2000);
  const byType = new Map<string, number[]>();
  for (const j of data ?? []) {
    const lo = j.salary_min_minor ?? j.salary_max_minor;
    const hi = j.salary_max_minor ?? j.salary_min_minor;
    if (lo == null || hi == null) continue;
    const factor =
      j.salary_period === "month" ? 1 : j.salary_period === "year" ? 1 / 12 : 0;
    if (!factor) continue;
    const mid = ((lo + hi) / 2) * factor;
    byType.set(j.type, [...(byType.get(j.type) ?? []), mid]);
  }
  const rows: SalaryRow[] = [];
  for (const [type, vals] of byType) {
    if (vals.length < MIN_SAMPLES) continue;
    vals.sort((a, b) => a - b);
    const m = vals.length >> 1;
    const median = vals.length % 2 ? vals[m]! : (vals[m - 1]! + vals[m]!) / 2;
    rows.push({
      type,
      count: vals.length,
      median: Math.round(median),
      min: Math.round(vals[0]!),
      max: Math.round(vals[vals.length - 1]!),
    });
  }
  return rows.sort((a, b) => b.count - a.count);
}
