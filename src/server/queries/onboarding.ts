import "server-only";
import { cache } from "react";
import { createClient } from "../supabase/server";

export const getProfileState = cache(async (userId: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(
      "id, full_name, headline, bio, region, city, locale, phone, goals, onboarding_step, completeness, deleted_at",
    )
    .eq("id", userId)
    .single();
  if (error) throw new Error(`profile query failed: ${error.message}`);
  return data;
});

export async function getOnboardingState(userId: string) {
  const supabase = await createClient();
  const [profile, personas, skills, cv] = await Promise.all([
    getProfileState(userId),
    supabase.from("user_personas").select("persona").eq("user_id", userId),
    supabase
      .from("user_skills")
      .select("skill_id, skills(id, slug, name)")
      .eq("user_id", userId)
      .order("created_at"),
    supabase
      .from("documents")
      .select("id, original_name")
      .eq("user_id", userId)
      .eq("kind", "cv")
      .order("created_at", { ascending: false })
      .limit(1),
  ]);
  return {
    profile,
    personas: (personas.data ?? []).map((p) => p.persona),
    skills: (skills.data ?? [])
      .map((s) => s.skills)
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
      .map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name as { en: string; fr: string },
      })),
    cv: cv.data?.[0] ?? null,
  };
}

export type CompletenessDetails = { score: number; missing: string[] };

export async function getMyCompleteness(): Promise<CompletenessDetails> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_profile_completeness");
  const d = (data ?? {}) as { score?: number; missing?: string[] };
  return { score: d.score ?? 0, missing: d.missing ?? [] };
}
