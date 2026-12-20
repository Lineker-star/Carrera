import "server-only";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { EmbeddingModel, LanguageModel } from "ai";
import { serverEnv } from "../env";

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

export function aiProviderName() {
  const env = serverEnv();
  const p = env.AI_PROVIDER;
  if (!p) return null;
  if (
    p === "mock" &&
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_MOCK_AI !== "1"
  )
    return null;
  return p;
}

const KEY_BY_PROVIDER = {
  google: "GOOGLE_GENERATIVE_AI_API_KEY",
  groq: "GROQ_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
  openai: "OPENAI_API_KEY",
} as const;

/** True when a provider and its credentials are configured. */
export function aiConfigured(): boolean {
  const p = aiProviderName();
  if (!p) return false;
  if (p === "mock") return true;
  return Boolean(serverEnv()[KEY_BY_PROVIDER[p]]);
}

export function modelId(kind: AiKind): string {
  const env = serverEnv();
  const p = aiProviderName() ?? "google";
  return (
    (kind === "chat" ? env.AI_MODEL_CHAT : env.AI_MODEL_FAST) ??
    DEFAULTS[p][kind]
  );
}

export async function getModel(kind: AiKind): Promise<LanguageModel> {
  const env = serverEnv();
  const p = aiProviderName();
  if (!p) throw new Error("ai_not_configured");
  const id = modelId(kind);
  switch (p) {
    case "mock": {
      const { createMockModel } = await import("./mock-model");
      return createMockModel();
    }
    case "google":
      return createGoogleGenerativeAI({
        apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY,
      })(id);
    case "openai":
      return createOpenAI({ apiKey: env.OPENAI_API_KEY }).chat(id);
    case "groq":
      return createOpenAI({
        apiKey: env.GROQ_API_KEY,
        baseURL: "https://api.groq.com/openai/v1",
      }).chat(id);
    case "openrouter":
      return createOpenAI({
        apiKey: env.OPENROUTER_API_KEY,
        baseURL: "https://openrouter.ai/api/v1",
      }).chat(id);
  }
}

function embedProviderName(): "google" | "openai" | "mock" | null {
  const env = serverEnv();
  const p = aiProviderName();
  if (!p) return null;
  if (p === "mock") return "mock";
  if (env.AI_EMBED_PROVIDER) return env.AI_EMBED_PROVIDER;
  return p === "google" || p === "openai" ? p : "google";
}

export function embeddingsConfigured(): boolean {
  const e = embedProviderName();
  if (!e) return false;
  if (e === "mock") return true;
  return Boolean(serverEnv()[KEY_BY_PROVIDER[e]]);
}

export function embeddingModelName(): string {
  const e = embedProviderName() ?? "google";
  return serverEnv().AI_MODEL_EMBED ?? DEFAULTS[e].embed;
}

export async function getEmbeddingModel(): Promise<{
  model: EmbeddingModel;
  providerOptions: Record<string, Record<string, unknown>>;
}> {
  const env = serverEnv();
  const e = embedProviderName();
  if (!e) throw new Error("ai_not_configured");
  const id = embeddingModelName();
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
        apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY,
      }).embeddingModel(id),
      providerOptions: { google: { outputDimensionality: env.AI_EMBED_DIM } },
    };
  }
  return {
    model: createOpenAI({ apiKey: env.OPENAI_API_KEY }).embedding(id),
    providerOptions: { openai: { dimensions: env.AI_EMBED_DIM } },
  };
}
