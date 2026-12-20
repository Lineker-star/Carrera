import "server-only";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { cache } from "react";
import { redirect } from "@/i18n/navigation";
import type { Database } from "@/types/database.types";
import { createClient } from "../supabase/server";

type PlatformRole = Database["public"]["Enums"]["platform_role"];

/** Verified user (`getUser()` validates the JWT with Supabase Auth) and whether the account is suspended. */
const getAuthState = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { user: null, suspended: false };
  const { data: suspended } = await supabase.rpc("my_suspended");
  return { user: data.user, suspended: suspended === true };
});

/** The signed-in user; suspended accounts count as signed out (actions and queries refuse them). */
export const getCurrentUser = cache(async () => {
  const { user, suspended } = await getAuthState();
  return suspended ? null : user;
});

export async function requireUser(next?: string) {
  const { user, suspended } = await getAuthState();
  if (suspended) {
    const locale = await getLocale();
    redirect({ href: "/suspended", locale });
  }
  if (!user) {
    const locale = await getLocale();
    redirect({
      href: { pathname: "/sign-in", query: next ? { next } : undefined },
      locale,
    });
  }
  return user!;
}

export async function getPlatformRoles(
  userId: string,
): Promise<PlatformRole[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("platform_roles")
    .select("role")
    .eq("user_id", userId);
  return (data ?? []).map((r) => r.role);
}

/** 404 (not 403) for non-staff so admin routes are not discoverable. */
export async function requirePlatformRole(allowed: PlatformRole[]) {
  const user = await requireUser("/admin");
  const roles = await getPlatformRoles(user.id);
  if (!roles.some((r) => allowed.includes(r))) notFound();
  return { user, roles };
}

/** Signed-in user who has finished (or skipped through) onboarding. */
export async function requireOnboardedUser(next?: string) {
  const user = await requireUser(next);
  const { getProfileState } = await import("../queries/onboarding");
  const profile = await getProfileState(user.id);
  if (profile.onboarding_step < 6) {
    const locale = await getLocale();
    redirect({ href: "/onboarding", locale });
  }
  return { user, profile };
}
