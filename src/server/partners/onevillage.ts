import "server-only";
import { createLooseAdminClient } from "../admin/loose";

const ORIGIN = "https://www.onevillage.site";
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function parseProviderSitemap(xml: string): string[] {
  const ids = new Set<string>();
  for (const m of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    try {
      const u = new URL(m[1]!);
      if (u.origin !== ORIGIN) continue;
      const id = /^\/p\/([0-9a-f-]{36})\/?$/.exec(u.pathname)?.[1];
      if (id && ID.test(id)) ids.add(id);
    } catch {
      /* ignore malformed entries */
    }
  }
  return [...ids];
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

function meta(html: string, prop: string): string | null {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']*)["']`,
    "i",
  );
  const v = re.exec(html)?.[1];
  return v ? decode(v) : null;
}

export type ProviderCard = {
  title: string;
  city: string | null;
  summary: string | null;
};

/** Reads the public share card of a verified provider. Returns null when the page is not a verified provider. */
export function parseProviderPage(html: string): ProviderCard | null {
  const desc = meta(html, "og:description") ?? meta(html, "description");
  if (!desc || !/^Prestataire vérifié/i.test(desc)) return null;
  const title = meta(html, "og:title");
  if (!title || title.length < 2) return null;
  const city = /\sà\s+([^—–|]{2,60})$/.exec(title)?.[1]?.trim() ?? null;
  const summary =
    desc
      .replace(/^Prestataire vérifié\s*[—–-]?\s*/i, "")
      .trim()
      .slice(0, 280) || null;
  return { title: title.slice(0, 200), city, summary };
}

/** Mirrors verified One Village service providers (public share pages) as link-out listings. */
export async function syncOneVillage(batch = 15) {
  const xml = await get("/sitemap.xml");
  if (!xml) throw new Error("onevillage_sitemap_unavailable");
  const ids = parseProviderSitemap(xml);
  const loose = createLooseAdminClient();
  const now = new Date().toISOString();

  const { data: existing } = await loose
    .from("partner_listings")
    .select("slug")
    .eq("provider", "onevillage")
    .eq("kind", "service");
  const known = new Set(
    ((existing ?? []) as { slug: string }[]).map((r) => r.slug),
  );
  const fresh = ids.filter((id) => !known.has(id)).slice(0, batch);

  let added = 0;
  for (const id of fresh) {
    const html = await get(`/p/${id}`);
    const card = html ? parseProviderPage(html) : null;
    if (!card) continue;
    const { error } = await loose.from("partner_listings").upsert(
      {
        provider: "onevillage",
        kind: "service",
        slug: id,
        url: `${ORIGIN}/p/${id}`,
        title: card.title,
        summary: card.summary,
        city: card.city,
        source: "sync",
        active: true,
        title_enriched: true,
        synced_at: now,
      },
      { onConflict: "provider,kind,slug" },
    );
    if (!error) added += 1;
  }
  await loose
    .from("partner_listings")
    .update({ synced_at: now, active: true })
    .eq("provider", "onevillage")
    .eq("kind", "service")
    .eq("source", "sync")
    .in("slug", ids.length ? ids : ["-"]);
  const { count: retired } = await loose
    .from("partner_listings")
    .update({ active: false }, { count: "exact" })
    .eq("provider", "onevillage")
    .eq("kind", "service")
    .eq("source", "sync")
    .lt("synced_at", now);
  return { found: ids.length, added, retired: retired ?? 0 };
}
