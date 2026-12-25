import "server-only";
import { createAdminClient } from "../admin/client";
import { serverEnv } from "../env";
import { aiConfigured } from "./provider";
import { aiRuntime } from "./runtime";

export type AiFeature = "chat" | "cv" | "path" | "coach" | "letter" | "embed";
export type AiBlock =
  | {
      ok: false;
      code: "ai_unavailable" | "ai_budget_reached" | "ai_quota_reached";
      used?: number;
      limit?: number;
    }
  | { ok: true; used: number; limit: number };

/** Checks configuration, the global monthly budget and the user's daily quota (counting one request). */
export async function beginAiCall(userId: string): Promise<AiBlock> {
  if (!(await aiConfigured())) return { ok: false, code: "ai_unavailable" };
  const admin = createAdminClient();
  const month = await admin.rpc("ai_month_cost_micro");
  const budgetMicro =
    ((await aiRuntime()).budgetUsd ?? serverEnv().AI_MONTHLY_BUDGET_USD) *
    1_000_000;
  if (!month.error && Number(month.data ?? 0) >= budgetMicro)
    return { ok: false, code: "ai_budget_reached" };
  const { data, error } = await admin.rpc("ai_consume_quota", {
    p_user: userId,
  });
  if (error || !data) return { ok: false, code: "ai_unavailable" };
  const q = data as { ok: boolean; used: number; limit: number };
  if (!q.ok)
    return {
      ok: false,
      code: "ai_quota_reached",
      used: q.used,
      limit: q.limit,
    };
  return { ok: true, used: q.used, limit: q.limit };
}

export async function recordAiCall(input: {
  userId: string | null;
  feature: AiFeature;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costMicro: number;
  latencyMs: number;
  status?: "ok" | "error" | "blocked";
  error?: string;
  conversationId?: string | null;
}) {
  try {
    await createAdminClient().rpc("ai_record_call", {
      p_user: input.userId as string,
      p_feature: input.feature,
      p_model: input.model,
      p_in: input.inputTokens,
      p_out: input.outputTokens,
      p_cost: input.costMicro,
      p_latency: input.latencyMs,
      p_status: input.status ?? "ok",
      p_error: input.error,
      p_conversation: input.conversationId ?? undefined,
    });
  } catch {
    // logging must never break the user's request
  }
}
