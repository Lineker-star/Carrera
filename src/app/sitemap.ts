import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { LEGAL_DOCS } from "@/lib/legal";
import { publicSiteUrl } from "@/lib/site";
import { createPublicClient } from "@/server/supabase/public";

export const revalidate = 3600;

function entry(
  path: string,
  lastModified?: string | null,
  priority = 0.5,
): MetadataRoute.Sitemap[number] {
  const base = publicSiteUrl();
  const url = (l: string) => `${base}/${l}${path === "/" ? "" : path}`;
  return {
    url: url(routing.defaultLocale),
    lastModified: lastModified ? new Date(lastModified) : undefined,
    priority,
    alternates: {
      languages: Object.fromEntries(routing.locales.map((l) => [l, url(l)])),
    },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const out: MetadataRoute.Sitemap = [
    entry("/", null, 1),
    entry("/courses", null, 0.8),
    entry("/discover", null, 0.9),
    entry("/openings", null, 0.8),
    entry("/companies", null, 0.6),
    entry("/salaries", null, 0.6),
    entry("/help", null, 0.5),
    entry("/legal", null, 0.3),
    ...LEGAL_DOCS.map((d) => entry(`/legal/${d}`, null, 0.3)),
  ];
  try {
    const db = createPublicClient();
    const [courses, jobs, orgs] = await Promise.all([
      db
        .from("courses")
        .select("slug, updated_at")
        .eq("status", "published")
        .limit(2000),
      db
        .from("jobs")
        .select("id, published_at")
        .eq("status", "published")
        .limit(5000),
      db
        .from("organizations")
        .select("slug, updated_at")
        .eq("verification", "verified")
        .limit(2000),
    ]);
    for (const c of courses.data ?? [])
      out.push(entry(`/courses/${c.slug}`, c.updated_at, 0.7));
    for (const j of jobs.data ?? [])
      out.push(entry(`/j/${j.id}`, j.published_at, 0.6));
    for (const o of orgs.data ?? [])
      out.push(entry(`/company/${o.slug}`, o.updated_at, 0.5));
  } catch {
    // the static entries are still valid if the database is unreachable
  }
  return out;
}
