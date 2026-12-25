import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "../admin/client";
import { serverEnv } from "../env";
import { openSecret } from "./secret-box";

export const AI_PROVIDERS = ["google", "groq", "openrouter", "openai"] as const;
export type AiProviderId = (typeof AI_PROVIDERS)[number];

export type AiRuntime = {
  /** Provider chosen in the admin console (null: use the environment). */
  provider: AiProviderId | null;
  modelChat: string | null;
  modelFast: string | null;
  publicBotEnabled: boolean;
  publicDailyLimit: number;
  budgetUsd: number | null;
  /** Keys saved in the admin console, decrypted. They override environment keys. */
  keys: Partial<Record<AiProviderId, string>>;
};

const EMPTY: AiRuntime = {
  provider: null,
  modelChat: null,
  modelFast: null,
  publicBotEnabled: true,
  publicDailyLimit: 20,
  budgetUsd: null,
  keys: {},
};

let cache: { at: number; value: AiRuntime } | null = null;
const TTL_MS = 30_000;

export function invalidateAiRuntime() {
  cache = null;
}

/** AI settings saved by admins, cached briefly. Falls back to environment-only when unavailable. */
export async function aiRuntime(): Promise<AiRuntime> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.value;
  let value = EMPTY;
  try {
    if (serverEnv().SUPABASE_SERVICE_ROLE_KEY) {
      const db = createAdminClient() as unknown as SupabaseClient;
      const [s, k] = await Promise.all([
        db.from("ai_settings").select("*").eq("id", true).maybeSingle(),
        db.from("ai_provider_keys").select("provider, key_cipher"),
      ]);
      const keys: AiRuntime["keys"] = {};
      for (const row of (k.data ?? []) as {
        provider: AiProviderId;
        key_cipher: string;
      }[]) {
        const plain = openSecret(row.key_cipher);
        if (plain) keys[row.provider] = plain;
      }
      const r = s.data as Record<string, unknown> | null;
      if (r)
        value = {
          provider: (r.provider as AiProviderId | null) ?? null,
          modelChat: (r.model_chat as string | null) ?? null,
          modelFast: (r.model_fast as string | null) ?? null,
          publicBotEnabled: r.public_bot_enabled !== false,
          publicDailyLimit: Number(r.public_daily_limit ?? 20),
          budgetUsd:
            r.monthly_budget_usd == null ? null : Number(r.monthly_budget_usd),
          keys,
        };
      else value = { ...EMPTY, keys };
    }
  } catch {
    value = EMPTY;
  }
  cache = { at: Date.now(), value };
  return value;
}
