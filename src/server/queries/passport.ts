import "server-only";
import { cache } from "react";
import { publicEnv } from "@/lib/env";
import { verifyPayload } from "@/lib/credentials";
import { serverEnv } from "../env";
import { createClient } from "../supabase/server";

export type LocalizedName = { en: string; fr: string };

export type PublicProfile = {
  id: string;
  handle: string;
  full_name: string | null;
  headline: string | null;
  bio?: string | null;
  region: string | null;
  city: string | null;
  country_code: string;
  avatar_path: string | null;
  open_to_work: boolean;
  skills?: {
    skill_id: string;
    slug: string;
    name: LocalizedName;
    level: number;
    source: "self" | "course" | "assessment" | "endorsement" | "org_verified";
    endorsements: number;
  }[];
  experience?: {
    title: string;
    company: string;
    location: string | null;
    start_date: string;
    end_date: string | null;
    description: string | null;
  }[];
  education?: {
    institution: string;
    degree: string;
    field: string | null;
    start_year: number;
    end_year: number | null;
  }[];
  portfolio?: {
    title: string;
    description: string | null;
    url: string | null;
    media_paths: string[];
  }[];
  credentials?: {
    code: string;
    title: LocalizedName;
    issuer_name: string;
    issued_at: string;
    type: string;
  }[];
};

export const getPublicProfile = cache(
  async (handle: string): Promise<PublicProfile | null> => {
    const supabase = await createClient();
    const { data } = await supabase.rpc("get_public_profile", {
      p_handle: handle.toLowerCase(),
    });
    return (data as PublicProfile | null) ?? null;
  },
);

export async function getMyEndorsements(userId: string): Promise<Set<string>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("endorsements")
    .select("skill_id")
    .eq("user_id", userId);
  return new Set((data ?? []).map((e) => e.skill_id));
}

export async function getMyEndorsementsGiven(
  endorserId: string,
  userId: string,
): Promise<Set<string>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("endorsements")
    .select("skill_id")
    .eq("endorser_id", endorserId)
    .eq("user_id", userId);
  return new Set((data ?? []).map((e) => e.skill_id));
}

export async function getPassport(userId: string) {
  const supabase = await createClient();
  const [profile, skills, experiences, educations, portfolio, credentials] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, handle, full_name, headline, bio, region, city, avatar_path, open_to_work, visibility, locale",
        )
        .eq("id", userId)
        .single(),
      supabase
        .from("user_skills")
        .select(
          "skill_id, level, source, endorsement_count, skills(id, slug, name)",
        )
        .eq("user_id", userId)
        .order("level", { ascending: false }),
      supabase
        .from("experiences")
        .select("*")
        .eq("user_id", userId)
        .order("start_date", { ascending: false }),
      supabase
        .from("educations")
        .select("*")
        .eq("user_id", userId)
        .order("start_year", { ascending: false }),
      supabase
        .from("portfolio_items")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("credentials")
        .select(
          "verification_code, type, title, issuer_name, issued_at, status, is_public, revoked_reason",
        )
        .eq("user_id", userId)
        .order("issued_at", { ascending: false }),
    ]);
  if (profile.error) throw new Error(profile.error.message);
  return {
    profile: profile.data,
    skills: (skills.data ?? [])
      .filter((s) => s.skills)
      .map((s) => ({
        skill_id: s.skill_id,
        level: s.level,
        source: s.source,
        endorsement_count: s.endorsement_count,
        slug: s.skills!.slug,
        name: s.skills!.name as LocalizedName,
      })),
    experiences: experiences.data ?? [],
    educations: educations.data ?? [],
    portfolio: portfolio.data ?? [],
    credentials: (credentials.data ?? []).map((c) => ({
      ...c,
      title: c.title as LocalizedName,
    })),
  };
}

export type CredentialCheck = {
  state: "valid" | "revoked" | "expired" | "tampered" | "not_found";
  credential?: {
    code: string;
    type: string;
    title: LocalizedName;
    issuer_name: string;
    holder_name: string | null;
    issued_at: string;
    expires_at: string | null;
    revoked_reason: string | null;
  };
};

/** Looks the credential up and re-verifies the Ed25519 signature against the stored payload. */
export async function checkCredential(code: string): Promise<CredentialCheck> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("verify_credential", { p_code: code });
  const row = data?.[0];
  if (!row) return { state: "not_found" };
  const credential = {
    code: row.verification_code,
    type: row.type,
    title: row.title as LocalizedName,
    issuer_name: row.issuer_name,
    holder_name: row.holder_name,
    issued_at: row.issued_at,
    expires_at: row.expires_at,
    revoked_reason: row.revoked_reason,
  };
  const key = serverEnv().CREDENTIAL_SIGNING_KEY;
  if (!key || !verifyPayload(row.payload, row.signature, key))
    return { state: "tampered", credential };
  if (row.status === "revoked") return { state: "revoked", credential };
  if (row.status === "expired") return { state: "expired", credential };
  return { state: "valid", credential };
}

export function avatarUrl(path: string | null): string | null {
  if (!path) return null;
  return `${publicEnv().NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${path}`;
}

export function portfolioMediaUrl(path: string): string {
  return `${publicEnv().NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/portfolio-media/${path}`;
}
