import { describe, expect, it } from "vitest";
import { languageSchema } from "@/features/onboarding/schemas";
import { LEGAL_DOCS, LEGAL_VERSION } from "@/lib/legal";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

describe("terms acceptance", () => {
  it("cannot create the account without accepting the terms", () => {
    expect(languageSchema.safeParse({ locale: "fr" }).success).toBe(false);
    expect(
      languageSchema.safeParse({ locale: "fr", acceptTerms: false }).success,
    ).toBe(false);
    expect(
      languageSchema.safeParse({ locale: "en", acceptTerms: true }).success,
    ).toBe(true);
  });

  it("uses a dated version string for the consent log", () => {
    expect(LEGAL_VERSION).toMatch(/^\d{4}-\d{2}$/);
  });
});

describe("legal texts", () => {
  for (const [name, msgs] of [
    ["en", en],
    ["fr", fr],
  ] as const) {
    it(`${name}: every legal document has a title and non-empty sections`, () => {
      for (const d of LEGAL_DOCS) {
        const doc = msgs.legal[d] as {
          title: string;
          sections: { h: string; p: string[] }[];
        };
        expect(doc.title.length).toBeGreaterThan(3);
        expect(doc.sections.length).toBeGreaterThanOrEqual(4);
        for (const s of doc.sections) {
          expect(s.h.length).toBeGreaterThan(2);
          expect(s.p.length).toBeGreaterThan(0);
        }
      }
    });
  }
  it("the employer policy forbids charging candidates in both languages", () => {
    expect(JSON.stringify(en.legal.employers)).toMatch(/payment|charge/i);
    expect(JSON.stringify(fr.legal.employers)).toMatch(/paiement|payer/i);
  });
});
