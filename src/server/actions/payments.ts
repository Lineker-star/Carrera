"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  checkoutSchema,
  payoutDecisionSchema,
  payoutSchema,
} from "@/features/payments/schemas";
import { cameroonOperator, normalizePhone } from "@/lib/phone";
import { fail, ok, type ActionResult } from "@/lib/result";
import { authedContext, mapDbError } from "../auth/action-context";
import { requirePlatformRole } from "../auth/guards";
import {
  providersFor,
  reconcilePending,
  settleOrder,
  startPayment,
  syncOrder,
} from "../payments/service";

export type CheckoutOutcome = {
  orderId: string;
  status: string;
  redirectUrl?: string;
};

export async function startCheckout(
  input: unknown,
): Promise<ActionResult<CheckoutOutcome>> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    const phoneIssue = parsed.error.issues.some((i) => i.path[0] === "phone");
    return fail(
      phoneIssue ? "invalid_phone" : "invalid_input",
      "Invalid checkout",
    );
  }
  const v = parsed.data;
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;

  let phone: string | undefined;
  if (v.channel !== "card") {
    phone = normalizePhone(v.phone ?? "") ?? undefined;
    if (!phone || !phone.startsWith("+237"))
      return fail("invalid_phone", "Invalid phone");
    const operator = cameroonOperator(phone);
    if (!operator) return fail("invalid_phone", "Unsupported operator");
    if (operator !== v.channel)
      return fail("phone_operator_mismatch", "Operator mismatch");
  }
  if (providersFor(v.channel).length === 0)
    return fail("payment_channel_unavailable", "Channel unavailable");

  const { data: order, error } = await ctx.supabase.rpc("create_order", {
    p_product: v.productId,
    p_key: v.idempotencyKey,
    p_org: v.orgId,
    p_meta: v.jobId ? { job_id: v.jobId } : {},
  });
  if (error) return mapDbError(error);

  if (order.status !== "pending")
    return ok({ orderId: order.id, status: order.status });

  const { data: product } = await ctx.supabase
    .from("products")
    .select("name")
    .eq("id", order.product_id)
    .single();
  const name = (product?.name ?? {}) as { en?: string };
  const started = await startPayment({
    order,
    productName: name.en ?? "Carreraa",
    channel: v.channel,
    phone,
    email: ctx.user.email ?? undefined,
  });
  revalidatePath("/", "layout");
  if (!started.ok) return fail(started.code, started.code);
  return ok({
    orderId: order.id,
    status: started.status === "pending" ? "pending" : "succeeded",
    redirectUrl: started.redirectUrl,
  });
}

/** Poll: asks the provider about a pending order and returns its current status. */
export async function checkOrder(
  orderId: string,
): Promise<ActionResult<{ status: string }>> {
  if (!z.uuid().safeParse(orderId).success)
    return fail("invalid_input", "Invalid order");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data: own } = await ctx.supabase
    .from("orders")
    .select("id, status")
    .eq("id", orderId)
    .maybeSingle();
  if (!own) return fail("not_found", "Order not found");
  if (own.status !== "pending") return ok({ status: own.status });
  try {
    const status = await syncOrder(orderId);
    if (status !== "pending") revalidatePath("/", "layout");
    return ok({ status });
  } catch {
    return ok({ status: "pending" });
  }
}

/** The buyer gives up on a pending payment. A late success from the provider still fulfils the order. */
export async function cancelOrder(
  orderId: string,
): Promise<ActionResult<{ status: string }>> {
  if (!z.uuid().safeParse(orderId).success)
    return fail("invalid_input", "Invalid order");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data: own } = await ctx.supabase
    .from("orders")
    .select("id, status, user_id")
    .eq("id", orderId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();
  if (!own) return fail("not_found", "Order not found");
  if (own.status === "pending") await settleOrder(orderId, "cancelled", "user");
  revalidatePath("/", "layout");
  return ok({ status: own.status === "pending" ? "cancelled" : own.status });
}

export async function requestPayout(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = payoutSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid payout");
  const phone = normalizePhone(parsed.data.phone);
  if (!phone || cameroonOperator(phone) !== parsed.data.method)
    return fail("invalid_phone", "Invalid phone");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("request_payout", {
    p_amount: parsed.data.amount,
    p_method: parsed.data.method,
    p_destination: phone,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok({ id: data });
}

export async function decidePayout(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = payoutDecisionSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid decision");
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("decide_payout", {
    p_payout: parsed.data.payoutId,
    p_action: parsed.data.action,
    p_note: parsed.data.note,
    p_ref: parsed.data.reference,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}

/** Finance/admin: run the reconciliation now instead of waiting for the cron. */
export async function reconcileNow(): Promise<
  ActionResult<{ checked: number; settled: number; expired: number }>
> {
  await requirePlatformRole(["finance", "admin"]);
  try {
    const r = await reconcilePending();
    revalidatePath("/", "layout");
    return ok(r);
  } catch {
    return fail("unknown", "Reconciliation failed");
  }
}

/** Admin: switch payments on or off (paid courses cannot be published while off). */
export async function setPaymentsLive(
  live: boolean,
): Promise<ActionResult<null>> {
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { error } = await ctx.supabase.rpc("set_payments_live", {
    p_live: live,
  });
  if (error) return mapDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}
