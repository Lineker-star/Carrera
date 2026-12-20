import "server-only";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { cache } from "react";
import { redirect } from "@/i18n/navigation";
import type { Database } from "@/types/database.types";
import { createClient } from "../supabase/server";

type PlatformRole = Database["public"]["Enums"]["platform_role"];

/** Verified user (`getUser()` validates the JWT with Supabase Auth). */
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
});

export async function requireUser(next?: string) {
  const user = await getCurrentUser();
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
