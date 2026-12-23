import "server-only";
import { createPublicClient } from "@/server/supabase/public";

export async function getPublicCompany(slug: string) {
  const db = createPublicClient();
  const { data: org } = await db
    .from("organizations")
    .select("id, name, slug, description, website, city, industry, size_range")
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
export async function searchPublicJobs(q: string | undefined, page: number) {
  const db = createPublicClient();
  const { data, error } = await db.rpc("search_jobs", {
    p_query: q ?? "",
    p_filters: {} as never,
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
    .select("name, slug, city, industry, size_range")
    .eq("verification", "verified")
    .order("name")
    .limit(100);
  if (q) query = query.ilike("name", `%${q.replace(/[%_,()]/g, " ")}%`);
  const { data } = await query;
  return data ?? [];
}
