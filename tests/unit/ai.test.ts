// @vitest-environment node
import { Document as DocxDocument, Packer, Paragraph } from "docx";
import {
  Document,
  Page,
  renderToBuffer,
  Text,
  View,
} from "@react-pdf/renderer";
import { createElement } from "react";
import { generateText, isStepCount, Output, streamText, tool } from "ai";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  CV_MAX_CHARS,
  cvPromptText,
  detectCvKind,
  extractCvText,
} from "@/server/ai/cv";
import { stripUnverifiedLinks } from "@/server/ai/links";
import {
  createMockModel,
  detectLanguage,
  hashEmbedding,
} from "@/server/ai/mock-model";
import { scrubPii } from "@/server/ai/pii";
import { costMicroUsd } from "@/server/ai/pricing";
import { cvSystemPrompt } from "@/server/ai/prompts/cv";
import { chatSystemPrompt } from "@/server/ai/prompts/chat";
import { cvAnalysisSchema } from "@/server/ai/schemas";
import { estimateWeeks } from "@/server/ai/skill-gap";

const CV_EN = [
  "Jane Mbarga",
  "Site Welder",
  "Email: jane@example.com  Phone: +237 699 00 00 01",
  "Skills: Welding, Blueprint reading, Safety",
  "Welder, Douala Steelworks, 2019 - 2023",
  "Bachelor in Mechanical Engineering, University of Douala, 2014 - 2017",
];
const CV_FR = [
  "Paul Etoundi",
  "Soudeur de chantier",
  "E-mail : paul@exemple.cm  Téléphone : 699 00 00 02",
  "Compétences : Soudure, Lecture de plans, Sécurité",
  "Soudeur, Aciéries de Douala, 2018 - 2022",
  "Licence en génie mécanique, Université de Yaoundé, 2013 - 2016, avec expérience et formation pour les ans",
];

async function pdfOf(lines: string[]) {
  const doc = createElement(
    Document,
    null,
    createElement(
      Page,
      { size: "A4" },
      createElement(
        View,
        null,
        ...lines.map((l, i) => createElement(Text, { key: i }, l)),
      ),
    ),
  );
  return Buffer.from(await renderToBuffer(doc as never));
}
async function docxOf(lines: string[]) {
  const d = new DocxDocument({
    sections: [{ children: lines.map((l) => new Paragraph(l)) }],
  });
  return Buffer.from(await Packer.toBuffer(d));
}

async function analyse(text: string) {
  const { output } = await generateText({
    model: createMockModel(),
    system: cvSystemPrompt(),
    prompt: cvPromptText(text),
    output: Output.object({ schema: cvAnalysisSchema }),
  });
  return output;
}

describe("CV analyzer (extraction → structured analysis)", () => {
  for (const [label, lines, lang] of [
    ["English", CV_EN, "en"],
    ["French", CV_FR, "fr"],
  ] as const) {
    for (const [fmt, make] of [
      ["PDF", pdfOf],
      ["DOCX", docxOf],
    ] as const) {
      it(`${fmt} in ${label}: extracts text, removes contact details and returns a valid analysis`, async () => {
        const buf = await make([...lines]);
        const kind = detectCvKind(
          buf,
          fmt === "PDF"
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          `cv.${fmt.toLowerCase()}`,
        );
        expect(kind).toBe(fmt.toLowerCase());
        const text = await extractCvText(buf, kind!);
        expect(text).toContain(lines[1]);
        const prompt = cvPromptText(text);
        expect(prompt).not.toMatch(/@/);
        expect(prompt).not.toMatch(/699 00 00/);
        const out = await analyse(text);
        expect(out.language).toBe(lang);
        expect(out.skills.length).toBeGreaterThanOrEqual(3);
        expect(out.experiences[0]?.company).toMatch(/Douala/);
        expect(out.education.length).toBeGreaterThan(0);
        for (const v of Object.values(out.scores))
          expect(v).toBeGreaterThanOrEqual(0);
      });
    }
  }

  it("rejects unreadable files and unknown types", async () => {
    expect(
      detectCvKind(Buffer.from("hello world"), "text/plain", "a.txt"),
    ).toBeNull();
    await expect(
      extractCvText(Buffer.from("PK\x03\x04garbage"), "docx"),
    ).rejects.toBeTruthy();
  });

  it("caps the text sent to the model", () => {
    expect(cvPromptText("a".repeat(CV_MAX_CHARS * 2)).length).toBe(
      CV_MAX_CHARS,
    );
  });
});

describe("guardrails", () => {
  it("scrubs e-mails and phone numbers", () => {
    const s = scrubPii(
      "Write to a.b@mail.cm or call +237 699 12 34 56 / 699123456 or 00237699123456",
    );
    expect(s).not.toMatch(/@|699 12|699123456|237699/);
  });

  it("removes job and course links the tools never returned", () => {
    const ok = "11111111-1111-1111-1111-111111111111";
    const text = `[Real](/j/${ok}) and [Ghost](/j/00000000-0000-0000-0000-00000000dead) and [Fake course](/courses/nope) and [Good course](/courses/welding-101) and https://x.cm/j/00000000-0000-0000-0000-00000000dead`;
    const out = stripUnverifiedLinks(text, {
      jobIds: [ok],
      courseSlugs: ["welding-101"],
    });
    expect(out).toContain(`/j/${ok}`);
    expect(out).toContain("/courses/welding-101");
    expect(out).not.toContain("dead");
    expect(out).not.toContain("/courses/nope");
    expect(out).toContain("Ghost");
  });

  it("never lets the assistant present a listing the tools did not return", async () => {
    const searchJobs = tool({
      description: "search",
      inputSchema: z.object({ query: z.string() }),
      execute: async () => ({
        count: 0,
        jobs: [] as { id: string; title: string }[],
      }),
    });
    const result = streamText({
      model: createMockModel(),
      system: chatSystemPrompt("en"),
      prompt: "FAKEJOB find me a welding job",
      tools: { searchJobs },
      stopWhen: isStepCount(4),
    });
    let text = "";
    for await (const part of result.stream)
      if (part.type === "text-delta")
        text +=
          (part as { text?: string; delta?: string }).text ??
          (part as { delta?: string }).delta ??
          "";
    expect(text).toContain("00000000-0000-0000-0000-00000000dead"); // the (mock) model tried to invent a job
    const shown = stripUnverifiedLinks(text, { jobIds: [], courseSlugs: [] });
    expect(shown).not.toContain("00000000-0000-0000-0000-00000000dead");
  });

  it("documents the grounding rules in the system prompt", () => {
    const p = chatSystemPrompt("fr");
    expect(p).toMatch(/NEVER invent jobs/);
    expect(p).toMatch(/never ask the user for money/i);
  });
});

describe("pricing, language and embeddings", () => {
  it("computes cost in micro-USD", () => {
    expect(costMicroUsd("gemini-2.5-flash", 1_000_000, 1_000_000)).toBe(
      2_800_000,
    );
    expect(costMicroUsd("mock-chat", 5000, 5000)).toBe(0);
    expect(costMicroUsd("some-unknown-model", 1000, 1000)).toBe(4000);
    expect(
      costMicroUsd("gemini-2.5-flash", 1000, 1000, { inPerM: 1, outPerM: 1 }),
    ).toBe(2000);
  });

  it("detects French and English", () => {
    expect(detectLanguage("Expérience et compétences avec formation")).toBe(
      "fr",
    );
    expect(detectLanguage("Experienced welder with safety training")).toBe(
      "en",
    );
  });

  it("estimates study weeks at 4 hours per week", () => {
    expect(estimateWeeks(null)).toBe(1);
    expect(estimateWeeks(600)).toBe(3);
    expect(estimateWeeks(30)).toBe(1);
  });

  it("hashed embeddings favour texts that share words", () => {
    const dot = (a: number[], b: number[]) =>
      a.reduce((s, x, i) => s + x * b[i], 0);
    const a = hashEmbedding("welding steel fabrication workshop douala", 768);
    const b = hashEmbedding("steel welding workshop", 768);
    const c = hashEmbedding("accountant payroll bookkeeping yaounde", 768);
    expect(a).toHaveLength(768);
    expect(dot(a, b)).toBeGreaterThan(dot(a, c));
  });
});
