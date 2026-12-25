import "server-only";
import { createLooseAdminClient } from "../admin/loose";
import { defaultModels } from "../ai/provider";
import { AI_PROVIDERS, aiRuntime, type AiProviderId } from "../ai/runtime";
import { serverEnv } from "../env";

const ENV_KEY = {
  google: "GOOGLE_GENERATIVE_AI_API_KEY",
  groq: "GROQ_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
  openai: "OPENAI_API_KEY",
} as const;

export type AiSettingsView = {
  provider: AiProviderId | null;
  modelChat: string;
  modelFast: string;
  publicBotEnabled: boolean;
  publicDailyLimit: number;
  budgetUsd: number;
  providers: {
    id: AiProviderId;
    saved: boolean;
    last4: string | null;
    fromEnv: boolean;
    defaults: { chat: string; fast: string };
  }[];
};

/** Admin view of the AI settings. Keys are never included, only whether one exists and its last 4 characters. */
export async function getAiSettingsView(): Promise<AiSettingsView> {
  const env = serverEnv();
  const rt = await aiRuntime();
  const { data } = await createLooseAdminClient()
    .from("ai_provider_keys")
    .select("provider, key_last4");
  const last4 = new Map(
    ((data ?? []) as { provider: string; key_last4: string }[]).map((r) => [
      r.provider,
      r.key_last4,
    ]),
  );
  return {
    provider: rt.provider,
    modelChat: rt.modelChat ?? "",
    modelFast: rt.modelFast ?? "",
    publicBotEnabled: rt.publicBotEnabled,
    publicDailyLimit: rt.publicDailyLimit,
    budgetUsd: rt.budgetUsd ?? env.AI_MONTHLY_BUDGET_USD,
    providers: AI_PROVIDERS.map((id) => ({
      id,
      saved: last4.has(id),
      last4: last4.get(id) ?? null,
      fromEnv: Boolean(env[ENV_KEY[id]]),
      defaults: { chat: defaultModels(id).chat, fast: defaultModels(id).fast },
    })),
  };
}
