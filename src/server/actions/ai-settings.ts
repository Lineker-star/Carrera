"use server";

import { generateText } from "ai";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/result";
import { auditAdmin, createLooseAdminClient } from "../admin/loose";
import { modelForProvider } from "../ai/provider";
import { AI_PROVIDERS, invalidateAiRuntime } from "../ai/runtime";
import { sealSecret } from "../ai/secret-box";
import { getCurrentUser, getPlatformRoles } from "../auth/guards";

async function adminUser() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (await getPlatformRoles(user.id)).includes("admin") ? user : null;
}

const provider = z.enum(AI_PROVIDERS);

/** Saves (encrypted) or replaces a provider API key. The key is never returned to the browser. */
export async function saveAiKey(
  input: unknown,
): Promise<ActionResult<{ last4: string }>> {
  const parsed = z
    .object({ provider, key: z.string().trim().min(12).max(400) })
    .safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid key");
  const user = await adminUser();
  if (!user) return fail("forbidden", "Admins only");
  let sealed: string;
  try {
    sealed = sealSecret(parsed.data.key);
  } catch {
    return fail("unknown", "Server secret missing");
  }
  const last4 = parsed.data.key.slice(-4);
  const { error } = await createLooseAdminClient()
    .from("ai_provider_keys")
    .upsert({
      provider: parsed.data.provider,
      key_cipher: sealed,
      key_last4: last4,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    });
  if (error) return fail("unknown", "Could not save");
  invalidateAiRuntime();
  await auditAdmin(user.id, "ai.key_saved", { provider: parsed.data.provider });
  revalidatePath("/admin/ai");
  return ok({ last4 });
}

export async function removeAiKey(input: unknown): Promise<ActionResult<null>> {
  const parsed = z.object({ provider }).safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid provider");
  const user = await adminUser();
  if (!user) return fail("forbidden", "Admins only");
  const { error } = await createLooseAdminClient()
    .from("ai_provider_keys")
    .delete()
    .eq("provider", parsed.data.provider);
  if (error) return fail("unknown", "Could not remove");
  invalidateAiRuntime();
  await auditAdmin(user.id, "ai.key_removed", {
    provider: parsed.data.provider,
  });
  revalidatePath("/admin/ai");
  return ok(null);
}

const settingsSchema = z.object({
  provider: provider.nullable(),
  modelChat: z.string().trim().max(120).nullable(),
  modelFast: z.string().trim().max(120).nullable(),
  publicBotEnabled: z.boolean(),
  publicDailyLimit: z.coerce.number().int().min(1).max(500),
  budgetUsd: z.coerce.number().positive().max(100000).nullable(),
});

export async function saveAiSettings(
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid settings");
  const user = await adminUser();
  if (!user) return fail("forbidden", "Admins only");
  const d = parsed.data;
  const { error } = await createLooseAdminClient()
    .from("ai_settings")
    .update({
      provider: d.provider,
      model_chat: d.modelChat || null,
      model_fast: d.modelFast || null,
      public_bot_enabled: d.publicBotEnabled,
      public_daily_limit: d.publicDailyLimit,
      monthly_budget_usd: d.budgetUsd,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", true);
  if (error) return fail("unknown", "Could not save");
  invalidateAiRuntime();
  await auditAdmin(user.id, "ai.settings_saved", { ...d });
  revalidatePath("/admin/ai");
  return ok(null);
}

/** Sends one tiny request with the provider's key to check that it works. */
export async function testAiProvider(
  input: unknown,
): Promise<ActionResult<{ model: string; ms: number }>> {
  const parsed = z.object({ provider }).safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid provider");
  if (!(await adminUser())) return fail("forbidden", "Admins only");
  const m = await modelForProvider(parsed.data.provider, "fast");
  if (!m) return fail("ai_no_key", "No key for this provider");
  const started = Date.now();
  try {
    await generateText({
      model: m.model,
      prompt: "Reply with the single word: ok",
      maxOutputTokens: 8,
    });
    return ok({ model: m.id, ms: Date.now() - started });
  } catch {
    return fail("ai_test_failed", "The provider rejected the request");
  }
}
