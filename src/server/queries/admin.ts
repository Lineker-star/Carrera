import "server-only";
import { createClient } from "../supabase/server";

export type Kpis = {
  users_total: number;
  users_7d: number;
  users_suspended: number;
  orgs_verified: number;
  orgs_pending: number;
  jobs_published: number;
  jobs_review: number;
  applications_7d: number;
  courses_published: number;
  courses_review: number;
  enrollments_7d: number;
  reports_open: number;
  messages_7d: number;
  signups_by_day: { day: string; count: number }[];
};

export async function getKpis(): Promise<Kpis | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("admin_dashboard");
  return (data as unknown as Kpis) ?? null;
}

export type AdminUser = {
  id: string;
  full_name: string | null;
  handle: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  created_at: string;
  suspended_at: string | null;
  roles: string[];
};

export async function findUsers(q: string): Promise<AdminUser[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("admin_find_users", {
    p_q: q,
    p_limit: 25,
  });
  return (data ?? []) as AdminUser[];
}

export async function listFlags() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("feature_flags")
    .select("key, enabled, updated_at")
    .order("key");
  return data ?? [];
}

export type AuditRow = {
  id: string;
  actor_id: string | null;
  actor_name: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  after: unknown;
  created_at: string;
};

export async function listAudit(opts: {
  action?: string;
  page: number;
}): Promise<{ rows: AuditRow[]; hasMore: boolean }> {
  const supabase = await createClient();
  const size = 30;
  let q = supabase
    .from("audit_logs")
    .select("id, actor_id, action, target_type, target_id, after, created_at")
    .order("created_at", { ascending: false })
    .range(opts.page * size, opts.page * size + size);
  if (opts.action)
    q = q.ilike("action", `${opts.action.replace(/[%_]/g, "")}%`);
  const { data } = await q;
  const rows = data ?? [];
  const actorIds = [
    ...new Set(rows.map((r) => r.actor_id).filter(Boolean)),
  ] as string[];
  const names = new Map<string, string>();
  if (actorIds.length) {
    const { data: ps } = await supabase
      .from("profiles")
      .select("id, full_name, handle")
      .in("id", actorIds);
    for (const p of ps ?? [])
      names.set(p.id, p.full_name || (p.handle as string | null) || p.id);
  }
  return {
    rows: rows.slice(0, size).map((r) => ({
      ...r,
      actor_name: r.actor_id ? (names.get(r.actor_id) ?? null) : null,
    })),
    hasMore: rows.length > size,
  };
}

export type Bilingual = { en: string; fr: string };

export async function listBannersAdmin() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("site_banners")
    .select("id, message, level, link, starts_at, ends_at, active")
    .order("created_at", { ascending: false });
  return (data ?? []).map((b) => ({ ...b, message: b.message as Bilingual }));
}

export async function listFaqsAdmin() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("faqs")
    .select("id, question, answer, position, published")
    .order("position");
  return (data ?? []).map((f) => ({
    ...f,
    question: f.question as Bilingual,
    answer: f.answer as Bilingual,
  }));
}

export async function listPublicFaqs() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("faqs")
    .select("id, question, answer")
    .eq("published", true)
    .order("position");
  return (data ?? []).map((f) => ({
    id: f.id,
    question: f.question as Bilingual,
    answer: f.answer as Bilingual,
  }));
}

export async function listActiveBanners() {
  const supabase = await createClient();
  const now = new Date().toISOString();
  const { data } = await supabase
    .from("site_banners")
    .select("id, message, level, link")
    .eq("active", true)
    .lte("starts_at", now)
    .or(`ends_at.is.null,ends_at.gt.${now}`)
    .order("created_at", { ascending: false })
    .limit(2);
  return (data ?? []).map((b) => ({ ...b, message: b.message as Bilingual }));
}
