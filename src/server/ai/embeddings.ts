import "server-only";
import { embedMany } from "ai";
import { createAdminClient } from "../admin/client";
import { serverEnv } from "../env";
import { recordAiCall } from "./guard";
import { costFor } from "./run";
import {
  embeddingModelName,
  embeddingsConfigured,
  getEmbeddingModel,
} from "./provider";

export function toVectorLiteral(v: number[]): string {
  return `[${v.map((x) => Number(x.toFixed(6))).join(",")}]`;
}

/** Embeds one text (used for semantic search tools). */
export async function embedQuery(text: string): Promise<number[] | null> {
  if (!(await embeddingsConfigured())) return null;
  const { model, providerOptions } = await getEmbeddingModel();
  const { embeddings } = await embedMany({
    model,
    values: [text.slice(0, 2000)],
    providerOptions: providerOptions as never,
  });
  return embeddings[0] ?? null;
}

/**
 * Drains the embedding queue: embeds changed jobs, courses, skills and profiles and stores the
 * vectors. Safe to call repeatedly; failed rows are retried up to 5 times.
 */
export async function processEmbeddingQueue(limit = 20) {
  if (!(await embeddingsConfigured()))
    return { processed: 0, failed: 0, skipped: "not_configured" as const };
  const admin = createAdminClient();
  const dim = serverEnv().AI_EMBED_DIM;
  const { data: batch, error } = await admin.rpc("claim_embedding_batch", {
    p_limit: limit,
  });
  if (error) throw new Error(error.message);
  const rows = batch ?? [];
  if (rows.length === 0) return { processed: 0, failed: 0 };
  const items: { type: string; id: string; text: string }[] = [];
  let failed = 0;
  for (const r of rows) {
    const { data: text } = await admin.rpc("embedding_source", {
      p_type: r.entity_type,
      p_id: r.entity_id,
    });
    if (!text || text.trim().length < 3) {
      await admin.rpc("embedding_failed", {
        p_type: r.entity_type,
        p_id: r.entity_id,
        p_error: "empty source",
      });
      failed++;
      continue;
    }
    items.push({
      type: r.entity_type,
      id: r.entity_id,
      text: text.slice(0, 6000),
    });
  }
  if (items.length === 0) return { processed: 0, failed };
  const started = Date.now();
  const { model, providerOptions } = await getEmbeddingModel();
  let processed = 0;
  try {
    const { embeddings, usage } = await embedMany({
      model,
      values: items.map((i) => i.text),
      providerOptions: providerOptions as never,
    });
    for (let i = 0; i < items.length; i++) {
      const vec = embeddings[i];
      if (!vec || vec.length !== dim) {
        await admin.rpc("embedding_failed", {
          p_type: items[i].type,
          p_id: items[i].id,
          p_error: `bad dimension ${vec?.length}`,
        });
        failed++;
        continue;
      }
      const { error: e } = await admin.rpc("set_embedding", {
        p_type: items[i].type,
        p_id: items[i].id,
        p_vec: toVectorLiteral(vec),
      });
      if (e) {
        await admin.rpc("embedding_failed", {
          p_type: items[i].type,
          p_id: items[i].id,
          p_error: e.message,
        });
        failed++;
      } else processed++;
    }
    const tokens = usage?.tokens ?? 0;
    const name = await embeddingModelName();
    await recordAiCall({
      userId: null,
      feature: "embed",
      model: name,
      inputTokens: tokens,
      outputTokens: 0,
      costMicro: costFor(name, tokens, 0),
      latencyMs: Date.now() - started,
    });
  } catch (e) {
    for (const it of items)
      await admin.rpc("embedding_failed", {
        p_type: it.type,
        p_id: it.id,
        p_error: e instanceof Error ? e.message : "error",
      });
    failed += items.length;
  }
  return { processed, failed };
}
