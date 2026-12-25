import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "../supabase/server";

// Typed loosely until `pnpm db:types` has been run against migration 0052.
async function db() {
  return (await createClient()) as unknown as SupabaseClient;
}

export type AdminStats = {
  days: number;
  totals: Record<
    | "users"
    | "active_30d"
    | "profiles_complete"
    | "open_to_work"
    | "orgs"
    | "orgs_verified"
    | "jobs_published"
    | "applications"
    | "courses_published"
    | "enrollments"
    | "completions"
    | "posts"
    | "connections"
    | "messages"
    | "recommendations"
    | "ai_conversations",
    number
  >;
  personas: Record<string, number>;
  cities: { city: string; count: number }[];
  series: {
    day: string;
    signups: number;
    applications: number;
    enrollments: number;
    posts: number;
  }[];
};

export async function getAdminStats(days = 30): Promise<AdminStats | null> {
  const { data, error } = await (
    await db()
  ).rpc("admin_stats", { p_days: days });
  return error ? null : (data as AdminStats);
}

export const USER_FILTERS = [
  "all",
  "new",
  "incomplete",
  "employers",
  "staff",
  "suspended",
] as const;
export type UserFilter = (typeof USER_FILTERS)[number];
export const USERS_PAGE = 25;

export type DirectoryUser = {
  id: string;
  full_name: string | null;
  handle: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  created_at: string;
  suspended_at: string | null;
  roles: string[];
  completeness: number;
  last_sign_in_at: string | null;
  total: number;
};

export async function listUsers(q: string, filter: UserFilter, page: number) {
  const client = await db();
  const { data, error } = await client.rpc("admin_list_users", {
    p_q: q,
    p_filter: filter,
    p_limit: USERS_PAGE,
    p_offset: (Math.max(page, 1) - 1) * USERS_PAGE,
  });
  if (!error) {
    const rows = (data ?? []) as DirectoryUser[];
    return { rows, total: Number(rows[0]?.total ?? 0) };
  }
  // before migration 0052 is applied: the original search keeps the page usable
  const old = await client.rpc("admin_find_users", {
    p_q: q,
    p_limit: USERS_PAGE,
  });
  const rows = (
    (old.data ?? []) as Omit<
      DirectoryUser,
      "completeness" | "last_sign_in_at" | "total"
    >[]
  ).map((r) => ({ ...r, completeness: 0, last_sign_in_at: null, total: 0 }));
  return { rows, total: rows.length };
}

export type UserDetail = {
  id: string;
  full_name: string | null;
  handle: string | null;
  headline: string | null;
  city: string | null;
  locale: string;
  email: string | null;
  phone: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  suspended_at: string | null;
  completeness: number;
  open_to_work: boolean;
  roles: string[];
  personas: string[];
  orgs: { id: string; name: string; role: string; verification: string }[];
  counts: Record<
    | "applications"
    | "enrollments"
    | "completed"
    | "posts"
    | "connections"
    | "reports_against"
    | "ai_conversations",
    number
  >;
};

export async function getUserDetail(id: string): Promise<UserDetail | null> {
  const { data, error } = await (
    await db()
  ).rpc("admin_user_detail", { p_user: id });
  return error ? null : (data as UserDetail);
}
