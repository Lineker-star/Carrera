import "server-only";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { EmbeddingModel, LanguageModel } from "ai";
import { serverEnv } from "../env";
import { aiRuntime, type AiProviderId } from "./runtime";

/**
 * Provider abstraction (spec 11.1). Model ids are env-configurable because
 * providers rename models often; the defaults below are only starting points
 * and must be checked against the provider's current model list before launch.
 */
const DEFAULTS = {
  google: {
    chat: "gemini-2.5-flash",
    fast: "gemini-2.5-flash-lite",
    embed: "gemini-embedding-001",
  },
  groq: {
    chat: "llama-3.3-70b-versatile",
    fast: "llama-3.1-8b-instant",
    embed: "",
  },
  openrouter: {
    chat: "google/gemini-2.5-flash",
    fast: "google/gemini-2.5-flash-lite",
    embed: "",
  },
  openai: {
    chat: "gpt-4.1-mini",
    fast: "gpt-4.1-mini",
    embed: "text-embedding-3-small",
  },
  mock: { chat: "mock-chat", fast: "mock-fast", embed: "mock-embed" },
} as const;

export type AiKind = "chat" | "fast";

const ENV_KEY = {
  google: "GOOGLE_GENERATIVE_AI_API_KEY",
  groq: "GROQ_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
  openai: "OPENAI_API_KEY",
} as const;

/** The key for a provider: the one saved in the admin console wins over the environment. */
async function apiKey(p: AiProviderId): Promise<string | undefined> {
  const rt = await aiRuntime();
  return rt.keys[p] ?? serverEnv()[ENV_KEY[p]];
}

/** Provider in use: chosen in the admin console when that provider has a key, otherwise the environment. */
export async function aiProviderName() {
  const rt = await aiRuntime();
  if (rt.provider && (await apiKey(rt.provider))) return rt.provider;
  const p = serverEnv().AI_PROVIDER;
  if (!p) return null;
  if (
    p === "mock" &&
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_MOCK_AI !== "1"
  )
    return null;
  return p;
}

/** True when a provider and its credentials are configured. */
export async function aiConfigured(): Promise<boolean> {
  const p = await aiProviderName();
  if (!p) return false;
  if (p === "mock") return true;
  return Boolean(await apiKey(p));
}

export async function modelId(kind: AiKind): Promise<string> {
  const env = serverEnv();
  const rt = await aiRuntime();
  const p = (await aiProviderName()) ?? "google";
  const fromAdmin =
    rt.provider === p ? (kind === "chat" ? rt.modelChat : rt.modelFast) : null;
  return (
    fromAdmin ??
    (kind === "chat" ? env.AI_MODEL_CHAT : env.AI_MODEL_FAST) ??
    DEFAULTS[p][kind]
  );
}

async function build(p: AiProviderId, id: string): Promise<LanguageModel> {
  switch (p) {
    case "google":
      return createGoogleGenerativeAI({ apiKey: await apiKey("google") })(id);
    case "openai":
      return createOpenAI({ apiKey: await apiKey("openai") }).chat(id);
    case "groq":
      return createOpenAI({
        apiKey: await apiKey("groq"),
        baseURL: "https://api.groq.com/openai/v1",
      }).chat(id);
    case "openrouter":
      return createOpenAI({
        apiKey: await apiKey("openrouter"),
        baseURL: "https://openrouter.ai/api/v1",
      }).chat(id);
  }
}

/** A model for one named provider and kind, used by the admin "test connection" button. */
export async function modelForProvider(
  p: AiProviderId,
  kind: AiKind,
): Promise<{ model: LanguageModel; id: string } | null> {
  if (!(await apiKey(p))) return null;
  const rt = await aiRuntime();
  const id =
    (rt.provider === p
      ? kind === "chat"
        ? rt.modelChat
        : rt.modelFast
      : null) ?? DEFAULTS[p][kind];
  return { model: await build(p, id), id };
}

export async function getModel(kind: AiKind): Promise<LanguageModel> {
  const p = await aiProviderName();
  if (!p) throw new Error("ai_not_configured");
  if (p === "mock") {
    const { createMockModel } = await import("./mock-model");
    return createMockModel();
  }
  return build(p, await modelId(kind));
}

export function defaultModels(p: AiProviderId) {
  return DEFAULTS[p];
}

async function embedProviderName(): Promise<
  "google" | "openai" | "mock" | null
> {
  const env = serverEnv();
  const p = await aiProviderName();
  if (!p) return null;
  if (p === "mock") return "mock";
  if (env.AI_EMBED_PROVIDER) return env.AI_EMBED_PROVIDER;
  return p === "google" || p === "openai" ? p : "google";
}

export async function embeddingsConfigured(): Promise<boolean> {
  const e = await embedProviderName();
  if (!e) return false;
  if (e === "mock") return true;
  return Boolean(await apiKey(e));
}

export async function embeddingModelName(): Promise<string> {
  const e = (await embedProviderName()) ?? "google";
  return serverEnv().AI_MODEL_EMBED ?? DEFAULTS[e].embed;
}

export async function getEmbeddingModel(): Promise<{
  model: EmbeddingModel;
  providerOptions: Record<string, Record<string, unknown>>;
}> {
  const env = serverEnv();
  const e = await embedProviderName();
  if (!e) throw new Error("ai_not_configured");
  const id = await embeddingModelName();
  if (e === "mock") {
    const { createMockEmbeddingModel } = await import("./mock-model");
    return {
      model: createMockEmbeddingModel(env.AI_EMBED_DIM),
      providerOptions: {},
    };
  }
  if (e === "google") {
    return {
      model: createGoogleGenerativeAI({
        apiKey: await apiKey("google"),
      }).embeddingModel(id),
      providerOptions: { google: { outputDimensionality: env.AI_EMBED_DIM } },
    };
  }
  return {
    model: createOpenAI({ apiKey: await apiKey("openai") }).embedding(id),
    providerOptions: { openai: { dimensions: env.AI_EMBED_DIM } },
  };
}
