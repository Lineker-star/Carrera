import "server-only";
import { cache } from "react";
import { createAdminClient } from "../admin/client";
import { createClient } from "../supabase/server";

export type LocalizedName = { en: string; fr: string };

export const paymentsLive = cache(async (): Promise<boolean> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("feature_flags")
    .select("enabled")
    .eq("key", "payments_live")
    .maybeSingle();
  return data?.enabled === true;
});

export async function getProduct(id: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(
      "id, code, kind, ref_id, name, price_minor, currency, attributes, active",
    )
    .eq("id", id)
    .eq("active", true)
    .maybeSingle();
  return data
    ? {
        ...data,
        name: data.name as LocalizedName,
        attributes: data.attributes as Record<string, number>,
      }
    : null;
}

export async function getProductByCode(code: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("id, code, kind, ref_id, name, price_minor, currency, attributes")
    .eq("code", code)
    .eq("active", true)
    .maybeSingle();
  return data
    ? {
        ...data,
        name: data.name as LocalizedName,
        attributes: data.attributes as Record<string, number>,
      }
    : null;
}

export async function listProducts(
  kind: "job_pack" | "featured_job" | "subscription",
) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("id, code, kind, name, price_minor, currency, attributes")
    .eq("kind", kind)
    .eq("active", true)
    .order("price_minor");
  return (data ?? []).map((p) => ({
    ...p,
    name: p.name as LocalizedName,
    attributes: p.attributes as Record<string, number>,
  }));
}

export async function getOrder(id: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select(
      "id, status, amount_minor, currency, channel, phone_masked, provider, receipt_no, failure_reason, paid_at, created_at, metadata, org_id, products(kind, name, ref_id)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  return {
    ...data,
    product: data.products
      ? {
          kind: data.products.kind,
          name: data.products.name as LocalizedName,
          ref_id: data.products.ref_id,
        }
      : null,
  };
}

export async function listMyOrders(limit = 50) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select(
      "id, status, amount_minor, currency, receipt_no, created_at, products(kind, name)",
    )
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map((o) => ({
    ...o,
    name: (o.products?.name ?? { en: "", fr: "" }) as LocalizedName,
  }));
}

export async function getMySubscription(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("subscriptions")
    .select("plan, current_period_end")
    .eq("user_id", userId)
    .eq("plan", "plus")
    .maybeSingle();
  return data && new Date(data.current_period_end) > new Date() ? data : null;
}

export async function getOrgBilling(orgId: string) {
  const supabase = await createClient();
  const [credits, orders] = await Promise.all([
    supabase
      .from("org_job_credits")
      .select("balance")
      .eq("org_id", orgId)
      .maybeSingle(),
    supabase
      .from("orders")
      .select(
        "id, status, amount_minor, currency, receipt_no, created_at, products(name)",
      )
      .eq("org_id", orgId)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  return {
    credits: credits.data?.balance ?? 0,
    orders: (orders.data ?? []).map((o) => ({
      ...o,
      name: (o.products?.name ?? { en: "", fr: "" }) as LocalizedName,
    })),
  };
}

export async function getEarnings() {
  const supabase = await createClient();
  const [summary, entries, payouts] = await Promise.all([
    supabase.rpc("my_earnings"),
    supabase
      .from("ledger_entries")
      .select("id, direction, amount_minor, currency, memo, created_at")
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("payouts")
      .select(
        "id, amount_minor, currency, method, status, note, payout_ref, created_at, destination",
      )
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  const s = (summary.data ?? {}) as Record<string, number>;
  return {
    lifetime: Number(s.lifetime ?? 0),
    paidOut: Number(s.paid_out ?? 0),
    pending: Number(s.pending ?? 0),
    available: Number(s.available ?? 0),
    entries: entries.data ?? [],
    payouts: payouts.data ?? [],
  };
}

export async function getFinanceOverview(days = 30) {
  const supabase = await createClient();
  const [summary, orders, bad, events] = await Promise.all([
    supabase.rpc("finance_summary", { p_days: days }),
    supabase
      .from("orders")
      .select(
        "id, status, amount_minor, fee_minor, currency, provider, channel, receipt_no, created_at, products(name)",
      )
      .order("created_at", { ascending: false })
      .limit(40),
    supabase.rpc("unbalanced_orders"),
    supabase
      .from("payment_events")
      .select("id", { count: "exact", head: true })
      .is("processed_at", null),
  ]);
  const s = (summary.data ?? {}) as Record<string, unknown>;
  return {
    summary: {
      orders: (s.orders ?? {}) as Record<string, number>,
      gross: Number(s.gross ?? 0),
      fees: Number(s.fees ?? 0),
      platformRevenue: Number(s.platform_revenue ?? 0),
      instructorLiability: Number(s.instructor_liability ?? 0),
      pendingPayouts: Number(s.pending_payouts ?? 0),
      debits: Number(s.ledger_debits ?? 0),
      credits: Number(s.ledger_credits ?? 0),
    },
    orders: (orders.data ?? []).map((o) => ({
      ...o,
      name: (o.products?.name ?? { en: "", fr: "" }) as LocalizedName,
    })),
    unbalanced: (bad.data ?? []).length,
    unprocessedEvents: events.count ?? 0,
  };
}

/** Finance/admin pages only: caller must have passed requirePlatformRole. */
export async function listPayouts(status?: string) {
  const supabase = await createClient();
  let q = supabase
    .from("payouts")
    .select(
      "id, instructor_id, amount_minor, currency, method, destination, status, note, payout_ref, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(60);
  if (status) q = q.eq("status", status);
  const { data } = await q;
  const ids = [...new Set((data ?? []).map((p) => p.instructor_id))];
  const { data: profiles } = ids.length
    ? await createAdminClient()
        .from("profiles")
        .select("id, full_name, handle")
        .in("id", ids)
    : { data: [] };
  const byId = new Map(
    (profiles ?? []).map((p) => [p.id, p.full_name || p.handle || "—"]),
  );
  return (data ?? []).map((p) => ({
    ...p,
    instructor: byId.get(p.instructor_id) ?? "—",
  }));
}

export async function getJobFeaturedUntil(
  jobId: string,
): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("jobs")
    .select("featured_until")
    .eq("id", jobId)
    .maybeSingle();
  const until = data?.featured_until;
  return until && new Date(until) > new Date() ? until : null;
}
