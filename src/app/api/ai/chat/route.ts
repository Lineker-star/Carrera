import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  validateUIMessages,
  type UIMessage,
} from "ai";
import { z } from "zod";
import { beginAiCall, recordAiCall } from "@/server/ai/guard";
import { scrubPii } from "@/server/ai/pii";
import { costFor, usageTokens } from "@/server/ai/run";
import { chatSystemPrompt } from "@/server/ai/prompts/chat";
import { aiConfigured, getModel, modelId } from "@/server/ai/provider";
import { createTools } from "@/server/ai/tools";
import { getCurrentUser } from "@/server/auth/guards";
import { createClient } from "@/server/supabase/server";

export const maxDuration = 60;

const bodySchema = z.object({
  messages: z.array(z.any()).min(1).max(60),
  conversationId: z.uuid().nullish(),
  locale: z.enum(["en", "fr"]).default("fr"),
});

function json(
  status: number,
  code: string,
  extra: Record<string, unknown> = {},
) {
  return Response.json({ error: { code, ...extra } }, { status });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return json(401, "unauthorized");
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(400, "invalid_input");
  if (!(await aiConfigured())) return json(503, "ai_unavailable");

  const supabase = await createClient();
  const tools = createTools(supabase, user.id);
  let messages: UIMessage[];
  try {
    messages = await validateUIMessages({
      messages: parsed.data.messages,
      tools,
    });
  } catch {
    return json(400, "invalid_input");
  }
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const lastText =
    lastUser?.parts.map((p) => (p.type === "text" ? p.text : "")).join("") ??
    "";
  if (!lastText.trim() || lastText.length > 2000)
    return json(400, "invalid_input");
  // bound the whole context window, not only the last message (cost control)
  if (JSON.stringify(messages.slice(-16)).length > 24_000)
    return json(413, "too_large");

  const gate = await beginAiCall(user.id);
  if (!gate.ok)
    return json(gate.code === "ai_quota_reached" ? 429 : 503, gate.code, {
      used: gate.used,
      limit: gate.limit,
    });

  // keep the context short and strip contact details from what the model sees
  const trimmed = messages.slice(-16).map((m) =>
    m.role === "user"
      ? {
          ...m,
          parts: m.parts.map((p) =>
            p.type === "text" ? { ...p, text: scrubPii(p.text) } : p,
          ),
        }
      : m,
  ) as UIMessage[];

  const model = await modelId("chat");
  const started = Date.now();
  const result = streamText({
    model: await getModel("chat"),
    system: chatSystemPrompt(parsed.data.locale),
    messages: await convertToModelMessages(trimmed),
    tools,
    stopWhen: isStepCount(5),
    onEnd: async (event) => {
      const t = usageTokens(event.usage);
      await recordAiCall({
        userId: user.id,
        feature: "chat",
        model,
        inputTokens: t.input,
        outputTokens: t.output,
        costMicro: costFor(model, t.input, t.output),
        latencyMs: Date.now() - started,
        conversationId: parsed.data.conversationId ?? null,
      });
    },
    onError: async ({ error }) => {
      await recordAiCall({
        userId: user.id,
        feature: "chat",
        model,
        inputTokens: 0,
        outputTokens: 0,
        costMicro: 0,
        latencyMs: Date.now() - started,
        status: "error",
        error: error instanceof Error ? error.message : "error",
      });
    },
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      originalMessages: messages,
      onEnd: async ({ messages: finalMessages }) => {
        const title = lastText.slice(0, 80);
        const cid = parsed.data.conversationId;
        const stored = finalMessages as never;
        if (cid) {
          const { data: updated } = await supabase
            .from("ai_conversations")
            .update({ messages: stored, updated_at: new Date().toISOString() })
            .eq("id", cid)
            .select("id");
          if (!updated?.length)
            await supabase
              .from("ai_conversations")
              .insert({ id: cid, user_id: user.id, title, messages: stored });
        } else {
          await supabase
            .from("ai_conversations")
            .insert({ user_id: user.id, title, messages: stored });
        }
      },
    }),
  });
}
