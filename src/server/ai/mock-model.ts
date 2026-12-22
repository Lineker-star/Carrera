import "server-only";
import { simulateReadableStream } from "ai";
import { MockEmbeddingModelV4, MockLanguageModelV4 } from "ai/test";

/**
 * Deterministic offline model used when AI_PROVIDER=mock (tests, demos, CI).
 * It reads the real prompt, so pipelines (text extraction → structured output,
 * tool calls → grounded answer) are exercised end to end without a provider.
 */

type Part = {
  type: string;
  text?: string;
  output?: unknown;
  toolName?: string;
};
type Msg = { role: string; content: string | Part[] };

const usage = {
  inputTokens: {
    total: 20,
    noCache: 20,
    cacheRead: undefined,
    cacheWrite: undefined,
  },
  outputTokens: { total: 30, text: 30, reasoning: undefined },
};
const STOP = { unified: "stop" as const, raw: undefined };
const TOOL_CALLS = { unified: "tool-calls" as const, raw: undefined };

function textOf(m: Msg | undefined): string {
  if (!m) return "";
  if (typeof m.content === "string") return m.content;
  return m.content
    .map((p) => (p.type === "text" ? (p.text ?? "") : ""))
    .join("\n");
}
function systemText(prompt: Msg[]): string {
  return prompt
    .filter((m) => m.role === "system")
    .map(textOf)
    .join("\n");
}
function lastUser(prompt: Msg[]): string {
  return textOf([...prompt].reverse().find((m) => m.role === "user"));
}

const FR_WORDS =
  /\b(et|le|la|les|des|une|un|avec|pour|dans|expérience|compétences|formation|ingénieur|stage|ans)\b/gi;
export function detectLanguage(text: string): "en" | "fr" {
  return (text.match(FR_WORDS)?.length ?? 0) >= 3 || /[éèêàçù]/i.test(text)
    ? "fr"
    : "en";
}

function cvObject(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const language = detectLanguage(text);
  const skillsLine = lines.find((l) =>
    /^(skills|compétences|competences)\s*[:\-]/i.test(l),
  );
  const skills = skillsLine
    ? skillsLine
        .replace(/^[^:\-]*[:\-]\s*/, "")
        .split(/[,;|]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 30)
    : [];
  const experiences = lines
    .filter(
      (l) =>
        /\b(19|20)\d{2}\b/.test(l) &&
        /[-–—]|\bto\b|\bà\b/.test(l) &&
        !/^(education|formation)/i.test(l),
    )
    .slice(0, 6)
    .map((l) => {
      const years = l.match(/\b(?:19|20)\d{2}\b/g) ?? [];
      const parts = l.split(",").map((x) => x.trim());
      const company = parts[1] && !/\d/.test(parts[1]) ? parts[1] : null;
      return {
        title:
          parts[0]
            .replace(/\b(?:19|20)\d{2}\b.*$/, "")
            .trim()
            .slice(0, 120) || l.slice(0, 60),
        company,
        start: years[0] ?? null,
        end: years[1] ?? null,
        description: null,
      };
    });
  const education = lines
    .filter((l) =>
      /\b(bachelor|master|licence|bts|dut|baccalauréat|baccalaureate|university|université|degree|diplôme)\b/i.test(
        l,
      ),
    )
    .slice(0, 4)
    .map((l) => {
      const parts = l.split(",").map((x) => x.trim());
      const years = l.match(/\b(?:19|20)\d{2}\b/g) ?? [];
      return {
        school: (parts[1] && !/\d/.test(parts[1]) ? parts[1] : parts[0]).slice(
          0,
          120,
        ),
        degree: parts[0].slice(0, 120),
        start: years[0] ?? null,
        end: years[1] ?? null,
      };
    });
  const has = (n: number) => Math.min(95, 40 + n * 8);
  return {
    language,
    headline: (lines[1] ?? lines[0] ?? "").slice(0, 120) || null,
    summary: null,
    skills,
    experiences,
    education,
    scores: {
      clarity: has(Math.min(lines.length, 6)),
      impact: has(experiences.length),
      ats: has(skills.length ? 5 : 2),
      skills: has(Math.min(skills.length, 6)),
    },
    feedback: [
      {
        section: language === "fr" ? "Expérience" : "Experience",
        suggestion:
          language === "fr"
            ? "Ajoutez des résultats chiffrés pour chaque poste."
            : "Add measurable results to each role.",
      },
    ],
  };
}

function structured(sys: string, prompt: string) {
  if (/analyse CVs/i.test(sys)) return cvObject(prompt);
  if (/interview coach for African job seekers/i.test(sys)) {
    const n = Number(sys.match(/exactly (\d+)/)?.[1] ?? 5);
    const fr = /French/.test(sys);
    return {
      questions: Array.from({ length: n }, (_, i) => ({
        text: fr
          ? `Question ${i + 1} : parlez-moi d'une situation difficile que vous avez gérée.`
          : `Question ${i + 1}: tell me about a difficult situation you handled.`,
        kind: i % 2 === 0 ? "behavioural" : "technical",
      })),
    };
  }
  if (/Give honest, kind, specific feedback/i.test(sys)) {
    const answer = prompt.split("Candidate answer:")[1] ?? "";
    const words = answer.trim().split(/\s+/).filter(Boolean).length;
    const s = Math.max(2, Math.min(9, Math.round(words / 8)));
    return {
      scores: { structure: s, clarity: s, content: s },
      strengths: ["Clear and relevant answer."],
      improvements: ["Add a concrete, measurable result."],
      example: "In my previous role I …",
    };
  }
  if (/summarising a practice session/i.test(sys)) {
    return {
      overall: 72,
      strengths: ["Good structure"],
      improvements: ["More metrics"],
      nextSteps: ["Practise two more answers"],
    };
  }
  return {};
}

function chatScript(prompt: Msg[]) {
  const last = prompt[prompt.length - 1];
  const user = lastUser(prompt);
  if (last?.role === "tool") {
    const raw = JSON.stringify(last.content);
    const titles = [...raw.matchAll(/\\?"title\\?":\s*\\?"([^"\\]+)\\?"/g)]
      .map((m) => m[1])
      .slice(0, 3);
    const ids = [...raw.matchAll(/\\?"id\\?":\s*\\?"([0-9a-f-]{36})\\?"/g)].map(
      (m) => m[1],
    );
    const slugs = [
      ...raw.matchAll(/\\?"slug\\?":\s*\\?"([a-z0-9-]+)\\?"/g),
    ].map((m) => m[1]);
    const toolName = (last.content as Part[]).find((p) => p.toolName)?.toolName;
    const fake = /FAKEJOB/.test(user)
      ? " Also see [Ghost Corp](/j/00000000-0000-0000-0000-00000000dead)."
      : "";
    if (toolName === "searchCourses" && titles.length)
      return {
        text: `I found: ${titles.map((t, i) => `[${t}](/courses/${slugs[i] ?? ""})`).join(", ")}.${fake}`,
      };
    if (titles.length)
      return {
        text: `I found: ${titles.map((t, i) => `[${t}](/j/${ids[i] ?? ""})`).join(", ")}.${fake}`,
      };
    return {
      text: `I could not find any matching listings on Carreraa right now. Try a broader search.${fake}`,
    };
  }
  if (/\b(course|cours|formation|learn)\b/i.test(user))
    return {
      tool: {
        name: "searchCourses",
        input: {
          query:
            user
              .replace(/\b(course|cours|formation|learn)s?\b/gi, "")
              .trim()
              .slice(0, 60) || "skills",
        },
      },
    };
  if (/\b(job|jobs|emploi|poste|work|travail|FAKEJOB)\b/i.test(user)) {
    const q = user
      .replace(
        /\b(find|me|a|an|some|job|jobs|emploi|poste|work|travail|FAKEJOB|please|for)\b/gi,
        "",
      )
      .replace(/\s+/g, " ")
      .trim();
    return { tool: { name: "searchJobs", input: { query: q.slice(0, 60) } } };
  }
  return {
    text: /\b(bonjour|salut)\b/i.test(user)
      ? "Bonjour ! Je suis l'assistant carrière de Carreraa. Comment puis-je vous aider ?"
      : "Hello! I am the Carreraa career assistant. Ask me about jobs, courses, your CV or interviews.",
  };
}

export function createMockModel() {
  return new MockLanguageModelV4({
    provider: "mock",
    modelId: "mock-chat",
    doGenerate: async (options) => {
      const prompt = options.prompt as unknown as Msg[];
      const sys = systemText(prompt);
      const user = lastUser(prompt);
      const wantsJson = options.responseFormat?.type === "json";
      if (wantsJson) {
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(structured(sys, user)),
            },
          ],
          finishReason: STOP,
          usage,
          warnings: [],
        };
      }
      let text = "Mock response.";
      if (/cover letters/i.test(sys)) {
        const fr = /French/.test(sys);
        text = fr
          ? "Madame, Monsieur,\n\nJe vous écris pour postuler à ce poste. Mes compétences correspondent à vos besoins.\n\nJe reste disponible pour un entretien."
          : "Dear hiring manager,\n\nI am writing to apply for this role. My skills match your needs.\n\nI would welcome an interview.";
      } else if (/career coach. Write a short motivating plan/i.test(sys)) {
        text = "Start with the first course, then build up step by step.";
      }
      return {
        content: [{ type: "text" as const, text }],
        finishReason: STOP,
        usage,
        warnings: [],
      };
    },
    doStream: async (options) => {
      const script = chatScript(options.prompt as unknown as Msg[]);
      const chunks = script.tool
        ? [
            {
              type: "tool-call" as const,
              toolCallId: `call-${Date.now()}`,
              toolName: script.tool.name,
              input: JSON.stringify(script.tool.input),
            },
            { type: "finish" as const, finishReason: TOOL_CALLS, usage },
          ]
        : [
            { type: "text-start" as const, id: "t1" },
            ...(script.text ?? "").match(/[\s\S]{1,24}/g)!.map((d) => ({
              type: "text-delta" as const,
              id: "t1",
              delta: d,
            })),
            { type: "text-end" as const, id: "t1" },
            { type: "finish" as const, finishReason: STOP, usage },
          ];
      return { stream: simulateReadableStream({ chunks: chunks as never[] }) };
    },
  });
}

/** Hashed bag-of-words embedding: texts sharing words get similar vectors. */
export function hashEmbedding(text: string, dim: number): number[] {
  const v = new Array<number>(dim).fill(0);
  for (const w of text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((x) => x.length > 2)) {
    let h = 2166136261;
    for (let i = 0; i < w.length; i++)
      h = Math.imul(h ^ w.charCodeAt(i), 16777619);
    v[Math.abs(h) % dim] += 1;
  }
  const norm = Math.sqrt(v.reduce((a, b) => a + b * b, 0)) || 1;
  return v.map((x) => x / norm);
}

export function createMockEmbeddingModel(dim: number) {
  return new MockEmbeddingModelV4({
    provider: "mock",
    modelId: "mock-embed",
    maxEmbeddingsPerCall: 64,
    doEmbed: async ({ values }) => ({
      embeddings: values.map((v: string) => hashEmbedding(v, dim)),
      usage: {
        tokens: values.reduce((a: number, v: string) => a + v.length / 4, 0),
      },
      warnings: [],
    }),
  });
}
