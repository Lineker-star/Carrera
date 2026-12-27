import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "../supabase/server";

export type PartnerListing = {
  id: string;
  kind: "service" | "job";
  url: string;
  title: string;
  summary: string | null;
  employer: string | null;
  city: string | null;
  job_type: string | null;
  closes_on: string | null;
  source: "sync" | "admin";
  active: boolean;
  created_at: string;
};

const cols =
  "id, kind, url, title, summary, employer, city, job_type, closes_on, source, active, created_at";

async function db() {
  return (await createClient()) as unknown as SupabaseClient;
}

const clean = (q?: string) =>
  q
    ?.trim()
    .replace(/[%_,()*]/g, " ")
    .slice(0, 60);

/** Live jobs posted by admins that are applied for on One Village. */
export async function listPartnerJobs(opts: {
  city?: string;
  q?: string;
  limit?: number;
}): Promise<PartnerListing[]> {
  let query = (await db())
    .from("partner_listings")
    .select(cols)
    .eq("kind", "job")
    .order("created_at", { ascending: false })
    .limit(Math.min(opts.limit ?? 6, 24));
  const city = clean(opts.city);
  if (city) query = query.ilike("city", `%${city}%`);
  const q = clean(opts.q);
  if (q)
    query = query.or(
      `title.ilike.%${q}%,employer.ilike.%${q}%,summary.ilike.%${q}%`,
    );
  const { data } = await query;
  return (data ?? []) as PartnerListing[];
}

/** Verified local service providers mirrored from One Village. */
export async function listPartnerServices(opts: {
  city?: string;
  q?: string;
  limit?: number;
}): Promise<{ rows: PartnerListing[]; total: number }> {
  let query = (await db())
    .from("partner_listings")
    .select(cols, { count: "exact" })
    .eq("kind", "service")
    .order("created_at", { ascending: false })
    .limit(Math.min(opts.limit ?? 6, 24));
  const city = clean(opts.city);
  if (city) query = query.ilike("city", `%${city}%`);
  const q = clean(opts.q);
  if (q) query = query.or(`title.ilike.%${q}%,summary.ilike.%${q}%`);
  const { data, count } = await query;
  return { rows: (data ?? []) as PartnerListing[], total: count ?? 0 };
}

/** Admin: every listing of a kind, including hidden and expired ones. */
export async function adminListings(kind: "job" | "service", limit = 100) {
  const { data } = await (
    await db()
  )
    .from("partner_listings")
    .select(cols)
    .eq("kind", kind)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as PartnerListing[];
}

export type AdminPartnerCourse = {
  id: string;
  slug: string;
  url: string;
  title: string;
  level: string | null;
  domain: string | null;
  source: "sync" | "admin";
  hidden: boolean;
  active: boolean;
};

export async function adminPartnerCourses(q?: string, limit = 60) {
  let query = (await db())
    .from("partner_courses")
    .select("id, slug, url, title, level, domain, source, hidden, active")
    .order("source", { ascending: false })
    .order("title", { ascending: true })
    .limit(limit);
  const s = clean(q);
  if (s) query = query.or(`title.ilike.%${s}%,domain.ilike.%${s}%`);
  const { data } = await query;
  return (data ?? []) as AdminPartnerCourse[];
}

export type PartnerStats = {
  courses: number;
  courses_hidden: number;
  courses_synced_at: string | null;
  services: number;
  services_synced_at: string | null;
  jobs: number;
  jobs_expired: number;
};

export async function getPartnerStats(): Promise<PartnerStats | null> {
  const { data } = await (await db()).rpc("admin_partner_stats");
  return (data as PartnerStats | null) ?? null;
}
