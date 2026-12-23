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
