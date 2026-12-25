import { streamText } from "ai";
import { z } from "zod";
import { recordAiCall } from "@/server/ai/guard";
import { INTERESTS, matchInterests, matchTopics } from "@/server/ai/knowledge";
import { scrubPii } from "@/server/ai/pii";
import { guideSystemPrompt } from "@/server/ai/prompts/guide";
import { guideGate, liveResults } from "@/server/ai/public-guide";
import { getModel, modelId } from "@/server/ai/provider";
import { costFor, usageTokens } from "@/server/ai/run";

export const maxDuration = 60;

const body = z.object({
  locale: z.enum(["en", "fr"]).default("fr"),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(2000),
      }),
    )
    .min(1)
    .max(12),
});

/**
 * Carreraa AI for visitors and members. With an AI provider it streams plain text; without one (or when the
 * visitor's free questions are used up) it answers from the built-in knowledge base as JSON. Never needs sign-in.
 */
export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "invalid_input" }, { status: 400 });
  const { locale } = parsed.data;
  const messages = parsed.data.messages.slice(-10);
  const last = messages.at(-1);
  if (
    !last ||
    last.role !== "user" ||
    !last.content.trim() ||
    last.content.length > 500
  )
    return Response.json({ error: "invalid_input" }, { status: 400 });
  const question = scrubPii(last.content);

  const gate = await guideGate();
  const live = await liveResults(question, locale);
  if (gate.mode === "kb") {
    const topics = matchTopics(question, locale);
    const interests = matchInterests(question);
    const coaching =
      topics.some((t) => t.id === "coach") || interests.length > 0;
    return Response.json({
      mode: "kb",
      reason: gate.reason,
      followUps:
        coaching && interests.length === 0
          ? INTERESTS.map((i) => i.label[locale])
          : [],
      topics: [
        ...interests.map((i) => ({
          id: `interest-${i.id}`,
          text: i[locale],
          links: [
            {
              href: `/openings?q=${encodeURIComponent(i.q[locale])}`,
              label:
                locale === "fr" ? "Voir les offres liées" : "See related jobs",
            },
            {
              href: `/courses?q=${encodeURIComponent(i.q[locale])}`,
              label:
                locale === "fr" ? "Voir les cours liés" : "See related courses",
            },
          ],
        })),
        ...topics.map((t) => ({
          id: t.id,
          text: t[locale],
          links: t.links.map((l) => ({ href: l.href, label: l[locale] })),
        })),
      ].slice(0, 3),
      jobs: live.jobs.map((j) => ({
        href: `/j/${j.id}`,
        label: `${j.title} · ${j.org_name}`,
      })),
      courses: [
        ...live.courses.map((c) => ({
          href: `/courses/${c.slug}`,
          label: c.title,
        })),
        ...live.partner.map((p) => ({
          href: p.url,
          label: `${p.title} (ACADEXXA)`,
        })),
      ],
    });
  }

  const model = await modelId("chat");
  const started = Date.now();
  const result = streamText({
    model: await getModel("chat"),
    system: guideSystemPrompt(locale, live.text),
    messages: messages.map((m, i) => ({
      role: m.role,
      content: i === messages.length - 1 ? question : scrubPii(m.content),
    })),
    maxOutputTokens: 700,
    onEnd: async (event) => {
      const t = usageTokens(event.usage);
      await recordAiCall({
        userId: null,
        feature: "chat",
        model,
        inputTokens: t.input,
        outputTokens: t.output,
        costMicro: costFor(model, t.input, t.output),
        latencyMs: Date.now() - started,
      });
    },
    onError: async ({ error }) => {
      await recordAiCall({
        userId: null,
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
  return result.toTextStreamResponse({
    headers: { "x-guide-mode": "ai", "cache-control": "no-store" },
  });
}
