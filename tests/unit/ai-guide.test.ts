import { beforeAll, describe, expect, it } from "vitest";
import { keywords } from "@/server/ai/public-guide";
import {
  INTERESTS,
  knowledgeText,
  matchInterests,
  matchTopics,
  TOPICS,
} from "@/server/ai/knowledge";

describe("Carreraa AI knowledge base", () => {
  it("has English and French text and working links for every topic", () => {
    for (const t of TOPICS) {
      expect(t.en.length).toBeGreaterThan(40);
      expect(t.fr.length).toBeGreaterThan(40);
      for (const l of t.links) expect(l.href).toMatch(/^\/(?!\/)/);
    }
  });

  it("answers common questions in both languages", () => {
    expect(matchTopics("How do I sign up?", "en")[0]?.id).toBe("start");
    expect(matchTopics("Comment créer un compte ?", "fr")[0]?.id).toBe("start");
    expect(
      matchTopics("Where can I find a job or internship", "en")[0]?.id,
    ).toBe("jobs");
    expect(matchTopics("Quels cours puis-je suivre ?", "fr")[0]?.id).toBe(
      "courses",
    );
    expect(matchTopics("what is the weather", "en")).toEqual([]);
  });

  it("orients by interest", () => {
    expect(matchInterests("I love coding and computers")[0]?.id).toBe("tech");
    expect(matchInterests("j'aime la photographie")[0]?.id).toBe("creative");
    expect(matchInterests("hello")).toEqual([]);
    expect(
      INTERESTS.every((i) => i.en && i.fr && i.label.en && i.label.fr),
    ).toBe(true);
  });

  it("puts the vision and every topic into the model instructions", () => {
    const text = knowledgeText("en");
    expect(text).toContain("VISION:");
    for (const t of TOPICS) expect(text).toContain(`[${t.id}]`);
  });
});

describe("search keywords", () => {
  it("drops short and filler words", () => {
    expect(keywords("How do I sign up and find a job as a developer?")).toEqual(
      ["developer"],
    );
  });
});

describe("provider key encryption", () => {
  beforeAll(() => {
    process.env.AI_SETTINGS_SECRET = "unit-test-secret-at-least-24-chars";
  });
  it("round-trips and rejects tampering", async () => {
    const { sealSecret, openSecret } = await import("@/server/ai/secret-box");
    const sealed = sealSecret("sk-test-1234567890");
    expect(sealed).not.toContain("sk-test");
    expect(openSecret(sealed)).toBe("sk-test-1234567890");
    const parts = sealed.split(".");
    parts[3] = Buffer.from("tampered").toString("base64");
    expect(openSecret(parts.join("."))).toBeNull();
    expect(openSecret("garbage")).toBeNull();
  });
});
