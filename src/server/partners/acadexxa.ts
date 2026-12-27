import "server-only";
import { createAdminClient } from "../admin/client";
import { createLooseAdminClient } from "../admin/loose";

const ORIGIN = "https://app.acadexxa.online";
type Level = "beginner" | "intermediate" | "advanced" | "expert" | "master";

/** Slugs look like `<domain>-<level number>-<level name>` or `<domain>-<n>-mastery-capstone`. */
const LEVEL_BY_N: Record<string, Level> = {
  "1": "beginner",
  "2": "intermediate",
  "3": "advanced",
  "4": "expert",
  "5": "master",
};

export function parseSlug(slug: string): {
  title: string;
  level: Level | null;
  domain: string;
} {
  const m = /^(.*?)-([1-5])-/.exec(slug);
  const domainSlug = m?.[1] ?? slug;
  const level = m ? (LEVEL_BY_N[m[2]!] ?? null) : null;
  const human = (s: string) =>
    s
      .split("-")
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  return {
    title: human(slug.replace(/-([1-5])-/, " – L$1 – ")).slice(0, 200),
    level,
    domain: human(domainSlug).slice(0, 120),
  };
}

export function parseSitemap(xml: string): string[] {
  const slugs = new Set<string>();
  for (const m of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    const loc = m[1]!;
    try {
      const u = new URL(loc);
      if (u.origin !== ORIGIN) continue;
      const s = /^\/courses\/([a-z0-9][a-z0-9-]{1,120})\/?$/.exec(u.pathname);
      if (s) slugs.add(s[1]!);
    } catch {
      /* ignore malformed entries */
    }
  }
  return [...slugs];
}

async function get(path: string): Promise<string | null> {
  const res = await fetch(`${ORIGIN}${path}`, {
    headers: {
      "user-agent": "CarreraPartnerSync/1.0",
      accept: "text/html,application/xml",
    },
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (!res?.ok) return null;
  const text = await res.text();
  return text.length > 2_000_000 ? null : text;
}

function decode(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

async function pageTitle(slug: string): Promise<string | null> {
  const html = await get(`/courses/${slug}`);
  if (!html) return null;
  const og =
    /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i.exec(
      html,
    );
  const t = og?.[1] ?? /<title[^>]*>([^<]+)<\/title>/i.exec(html)?.[1];
  if (!t) return null;
  const clean = decode(t)
    .replace(/\s*[|–—-]\s*ACADEXXA.*$/i, "")
    .trim();
  return clean.length >= 2 ? clean.slice(0, 200) : null;
}

/** Reads the public sitemap, upserts the catalogue and enriches a batch of titles from the course pages. */
export async function syncAcadexxa(enrichBatch = 12) {
  const xml = await get("/sitemap.xml");
  if (!xml) throw new Error("acadexxa_sitemap_unavailable");
  const slugs = parseSitemap(xml);
  if (slugs.length === 0) throw new Error("acadexxa_sitemap_empty");
  const admin = createAdminClient();
  const now = new Date().toISOString();

  const { data: existing } = await admin
    .from("partner_courses")
    .select("slug")
    .eq("provider", "acadexxa");
  const known = new Set((existing ?? []).map((r) => r.slug));
  const fresh = slugs
    .filter((s) => !known.has(s))
    .map((slug) => {
      const p = parseSlug(slug);
      return {
        provider: "acadexxa" as const,
        slug,
        url: `${ORIGIN}/courses/${slug}`,
        title: p.title,
        level: p.level,
        domain: p.domain,
        synced_at: now,
        active: true,
      };
    });
  if (fresh.length)
    await admin
      .from("partner_courses")
      .upsert(fresh, { onConflict: "provider,slug" });
  // keep existing rows alive, retire the ones the partner removed
  await admin
    .from("partner_courses")
    .update({ synced_at: now, active: true })
    .eq("provider", "acadexxa")
    .in(
      "slug",
      slugs.filter((s) => known.has(s)),
    );
  const { count: retired } = await createLooseAdminClient()
    .from("partner_courses")
    .update({ active: false }, { count: "exact" })
    .eq("provider", "acadexxa")
    .eq("source", "sync")
    .lt("synced_at", now);

  const { data: todo } = await admin
    .from("partner_courses")
    .select("slug")
    .eq("provider", "acadexxa")
    .eq("title_enriched", false)
    .eq("active", true)
    .limit(enrichBatch);
  let enriched = 0;
  for (const row of todo ?? []) {
    const title = await pageTitle(row.slug);
    await admin
      .from("partner_courses")
      .update(
        title ? { title, title_enriched: true } : { title_enriched: true },
      )
      .eq("provider", "acadexxa")
      .eq("slug", row.slug);
    if (title) enriched += 1;
  }
  return {
    found: slugs.length,
    added: fresh.length,
    retired: retired ?? 0,
    enriched,
  };
}
