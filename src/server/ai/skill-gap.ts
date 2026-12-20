import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

type Db = SupabaseClient<Database>;
type Name = { en: string; fr: string };

export type GapSkill = {
  id: string;
  slug: string;
  name: Name;
  required: boolean;
  minLevel: number;
  have: number | null;
};
export type GapCourse = {
  id: string;
  slug: string;
  title: string;
  weeks: number;
  skills: string[];
  priceMinor: number;
  currency: string;
};
export type SkillGap = {
  target: { kind: "job" | "role"; label: string; jobId: string | null };
  matched: GapSkill[];
  partial: GapSkill[];
  missing: GapSkill[];
  readiness: number;
  path: GapCourse[];
  uncovered: GapSkill[];
};

/** Weeks of study from the course duration, assuming ~4 hours per week for a working learner. */
export function estimateWeeks(estMinutes: number | null): number {
  const hours = (estMinutes ?? 240) / 60;
  return Math.max(1, Math.ceil(hours / 4));
}

/** Skills required by a job, or the skills most asked for in open jobs matching a role text. */
export async function requiredSkills(
  supabase: Db,
  target: { jobId: string } | { role: string },
): Promise<{
  label: string;
  jobId: string | null;
  skills: Omit<GapSkill, "have">[];
} | null> {
  if ("jobId" in target) {
    const { data: job } = await supabase
      .from("jobs")
      .select("id, title")
      .eq("id", target.jobId)
      .eq("status", "published")
      .maybeSingle();
    if (!job) return null;
    const { data } = await supabase
      .from("job_skills")
      .select("required, min_level, skills(id, slug, name)")
      .eq("job_id", job.id);
    const skills = (data ?? [])
      .filter((r) => r.skills)
      .map((r) => {
        const s = r.skills as unknown as {
          id: string;
          slug: string;
          name: Name;
        };
        return {
          id: s.id,
          slug: s.slug,
          name: s.name,
          required: r.required,
          minLevel: r.min_level,
        };
      });
    return { label: job.title, jobId: job.id, skills };
  }
  const { data: ids } = await supabase.rpc("search_jobs", {
    p_query: target.role,
    p_filters: {},
    p_sort: "relevance",
    p_limit: 12,
    p_offset: 0,
  });
  const jobIds = (ids ?? []).map((r) => r.id);
  if (jobIds.length === 0)
    return { label: target.role, jobId: null, skills: [] };
  const { data } = await supabase
    .from("job_skills")
    .select("job_id, required, min_level, skills(id, slug, name)")
    .in("job_id", jobIds);
  const tally = new Map<
    string,
    {
      s: { id: string; slug: string; name: Name };
      count: number;
      level: number;
      required: number;
    }
  >();
  for (const r of data ?? []) {
    if (!r.skills) continue;
    const s = r.skills as unknown as { id: string; slug: string; name: Name };
    const t = tally.get(s.id) ?? { s, count: 0, level: 0, required: 0 };
    t.count += 1;
    t.level += r.min_level;
    t.required += r.required ? 1 : 0;
    tally.set(s.id, t);
  }
  // keep skills that appear in at least a third of the sampled postings
  const threshold = Math.max(1, Math.ceil(jobIds.length / 3));
  const skills = [...tally.values()]
    .filter((t) => t.count >= threshold)
    .sort((a, b) => b.count - a.count)
    .slice(0, 12)
    .map((t) => ({
      id: t.s.id,
      slug: t.s.slug,
      name: t.s.name,
      required: t.required >= t.count / 2,
      minLevel: Math.max(1, Math.round(t.level / t.count)),
    }));
  return { label: target.role, jobId: null, skills };
}

/** Deterministic skill gap + ordered learning path built only from published platform courses. */
export async function computeSkillGap(
  supabase: Db,
  userId: string,
  target: { jobId: string } | { role: string },
): Promise<SkillGap | null> {
  const req = await requiredSkills(supabase, target);
  if (!req) return null;
  const { data: mine } = await supabase
    .from("user_skills")
    .select("skill_id, level")
    .eq("user_id", userId);
  const have = new Map((mine ?? []).map((m) => [m.skill_id, m.level]));
  const matched: GapSkill[] = [];
  const partial: GapSkill[] = [];
  const missing: GapSkill[] = [];
  for (const s of req.skills) {
    const lvl = have.get(s.id) ?? null;
    const g = { ...s, have: lvl };
    if (lvl === null) missing.push(g);
    else if (lvl >= s.minLevel) matched.push(g);
    else partial.push(g);
  }
  const total = req.skills.reduce((a, s) => a + (s.required ? 2 : 1), 0);
  const got = req.skills.reduce((a, s) => {
    const lvl = have.get(s.id);
    return lvl == null
      ? a
      : a + (s.required ? 2 : 1) * Math.min(lvl / Math.max(s.minLevel, 1), 1);
  }, 0);
  const readiness = total === 0 ? 0 : Math.round((100 * got) / total);

  const gapIds = [...missing, ...partial].map((s) => s.id);
  let path: GapCourse[] = [];
  let uncovered = [...missing, ...partial];
  if (gapIds.length) {
    const { data } = await supabase
      .from("course_skills")
      .select(
        "skill_id, level_gained, courses!inner(id, slug, title, est_minutes, price_minor, currency, status, rating_avg, enrollment_count)",
      )
      .in("skill_id", gapIds);
    type Row = {
      skill_id: string;
      level_gained: number;
      courses: {
        id: string;
        slug: string;
        title: string;
        est_minutes: number | null;
        price_minor: number;
        currency: string;
        status: string;
        rating_avg: number | null;
        enrollment_count: number;
      };
    };
    const rows = ((data ?? []) as unknown as Row[]).filter(
      (r) => r.courses.status === "published",
    );
    const byCourse = new Map<
      string,
      { c: Row["courses"]; skills: Set<string> }
    >();
    for (const r of rows) {
      const x = byCourse.get(r.courses.id) ?? {
        c: r.courses,
        skills: new Set<string>(),
      };
      x.skills.add(r.skill_id);
      byCourse.set(r.courses.id, x);
    }
    // greedy cover: take the course covering most uncovered gap skills (free and shorter first on ties)
    const remaining = new Set(gapIds);
    const ordered: GapCourse[] = [];
    while (remaining.size && byCourse.size) {
      let best: { c: Row["courses"]; skills: Set<string> } | null = null;
      let bestScore = 0;
      for (const x of byCourse.values()) {
        const cover = [...x.skills].filter((id) => remaining.has(id)).length;
        if (cover === 0) continue;
        const score =
          cover * 1000 -
          (x.c.est_minutes ?? 240) / 60 -
          (x.c.price_minor > 0 ? 0.5 : 0);
        if (score > bestScore || best === null) {
          best = x;
          bestScore = score;
        }
      }
      if (!best) break;
      const covered = [...best.skills].filter((id) => remaining.has(id));
      covered.forEach((id) => remaining.delete(id));
      byCourse.delete(best.c.id);
      ordered.push({
        id: best.c.id,
        slug: best.c.slug,
        title: best.c.title,
        weeks: estimateWeeks(best.c.est_minutes),
        skills: covered,
        priceMinor: best.c.price_minor,
        currency: best.c.currency,
      });
    }
    path = ordered;
    uncovered = [...missing, ...partial].filter((s) => remaining.has(s.id));
  }
  return {
    target: {
      kind: "jobId" in target ? "job" : "role",
      label: req.label,
      jobId: req.jobId,
    },
    matched,
    partial,
    missing,
    readiness,
    path,
    uncovered,
  };
}
