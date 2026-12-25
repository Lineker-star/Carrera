import "server-only";
import { generateText, Output, type LanguageModelUsage } from "ai";
import type { z } from "zod";
import { serverEnv } from "../env";
import { beginAiCall, recordAiCall, type AiFeature } from "./guard";
import { costMicroUsd } from "./pricing";
import { getModel, modelId, type AiKind } from "./provider";

export type AiFailure = {
  ok: false;
  code:
    "ai_unavailable" | "ai_budget_reached" | "ai_quota_reached" | "ai_failed";
  used?: number;
  limit?: number;
};
export type AiSuccess<T> = { ok: true; data: T; used: number; limit: number };

export function usageTokens(
  u: Pick<LanguageModelUsage, "inputTokens" | "outputTokens"> | undefined,
) {
  return { input: u?.inputTokens ?? 0, output: u?.outputTokens ?? 0 };
}

export function costFor(model: string, input: number, output: number) {
  const env = serverEnv();
  return costMicroUsd(model, input, output, {
    inPerM: env.AI_PRICE_IN_PER_M,
    outPerM: env.AI_PRICE_OUT_PER_M,
  });
}

type Base = {
  userId: string;
  feature: AiFeature;
  kind?: AiKind;
  system: string;
  prompt: string;
};

/** One quota-counted, logged structured generation. */
export async function runObject<S extends z.ZodType>(
  input: Base & { schema: S },
): Promise<AiSuccess<z.infer<S>> | AiFailure> {
  const gate = await beginAiCall(input.userId);
  if (!gate.ok) return gate;
  const kind = input.kind ?? "fast";
  const model = await modelId(kind);
  const started = Date.now();
  try {
    const result = await generateText({
      model: await getModel(kind),
      system: input.system,
      prompt: input.prompt,
      output: Output.object({ schema: input.schema }),
    });
    const t = usageTokens(result.usage);
    await recordAiCall({
      userId: input.userId,
      feature: input.feature,
      model,
      inputTokens: t.input,
      outputTokens: t.output,
      costMicro: costFor(model, t.input, t.output),
      latencyMs: Date.now() - started,
    });
    return {
      ok: true,
      data: result.output as z.infer<S>,
      used: gate.used,
      limit: gate.limit,
    };
  } catch (e) {
    await recordAiCall({
      userId: input.userId,
      feature: input.feature,
      model,
      inputTokens: 0,
      outputTokens: 0,
      costMicro: 0,
      latencyMs: Date.now() - started,
      status: "error",
      error: e instanceof Error ? e.message : "error",
    });
    return { ok: false, code: "ai_failed" };
  }
}

/** One quota-counted, logged text generation. */
export async function runText(
  input: Base,
): Promise<AiSuccess<string> | AiFailure> {
  const gate = await beginAiCall(input.userId);
  if (!gate.ok) return gate;
  const kind = input.kind ?? "fast";
  const model = await modelId(kind);
  const started = Date.now();
  try {
    const result = await generateText({
      model: await getModel(kind),
      system: input.system,
      prompt: input.prompt,
    });
    const t = usageTokens(result.usage);
    await recordAiCall({
      userId: input.userId,
      feature: input.feature,
      model,
      inputTokens: t.input,
      outputTokens: t.output,
      costMicro: costFor(model, t.input, t.output),
      latencyMs: Date.now() - started,
    });
    return { ok: true, data: result.text, used: gate.used, limit: gate.limit };
  } catch (e) {
    await recordAiCall({
      userId: input.userId,
      feature: input.feature,
      model,
      inputTokens: 0,
      outputTokens: 0,
      costMicro: 0,
      latencyMs: Date.now() - started,
      status: "error",
      error: e instanceof Error ? e.message : "error",
    });
    return { ok: false, code: "ai_failed" };
  }
}
