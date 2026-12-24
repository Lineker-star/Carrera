import "server-only";
import { createClient } from "../supabase/server";

export type PartnerCourse = {
  id: string;
  slug: string;
  url: string;
  title: string;
  level: string | null;
  domain: string | null;
};

const cols = "id, slug, url, title, level, domain";

/** Public catalogue mirrored from ACADEXXA. `q` matches title and domain. */
export async function listPartnerCourses(opts: {
  q?: string;
  level?: string;
  limit?: number;
}): Promise<{ rows: PartnerCourse[]; total: number }> {
  const supabase = await createClient();
  let query = supabase
    .from("partner_courses")
    .select(cols, { count: "exact" })
    .eq("provider", "acadexxa")
    .eq("active", true)
    .order("title", { ascending: true })
    .limit(Math.min(opts.limit ?? 6, 24));
  const q = opts.q
    ?.trim()
    .replace(/[%_,()]/g, " ")
    .slice(0, 60);
  if (q) query = query.or(`title.ilike.%${q}%,domain.ilike.%${q}%`);
  if (opts.level) query = query.eq("level", opts.level);
  const { data, count } = await query;
  return { rows: (data ?? []) as PartnerCourse[], total: count ?? 0 };
}

export async function listMyExternalCertificates(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("external_certificates")
    .select("id, provider, code, title, issued_on")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  return data ?? [];
}

/** ACADEXXA courses whose title or domain mentions any of the given skill/role terms. */
export async function suggestPartnerCourses(
  terms: string[],
  limit = 3,
): Promise<PartnerCourse[]> {
  const clean = [
    ...new Set(
      terms
        .map((t) =>
          t
            .replace(/[%_,().*]/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 40),
        )
        .filter((t) => t.length >= 3),
    ),
  ].slice(0, 8);
  if (clean.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("partner_courses")
    .select(cols)
    .eq("provider", "acadexxa")
    .eq("active", true)
    .or(
      clean
        .flatMap((t) => [`title.ilike.%${t}%`, `domain.ilike.%${t}%`])
        .join(","),
    )
    .order("title", { ascending: true })
    .limit(Math.min(limit, 6));
  return (data ?? []) as PartnerCourse[];
}
