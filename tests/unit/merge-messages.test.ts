import { describe, expect, it } from "vitest";
import { mergeMessages } from "@/i18n/merge";
import { localeDir } from "@/i18n/routing";

describe("mergeMessages", () => {
  it("falls back to the base for missing keys, deeply", () => {
    const base = { a: { x: "1", y: "2" }, b: "3" };
    expect(mergeMessages(base, { a: { x: "X" } })).toEqual({
      a: { x: "X", y: "2" },
      b: "3",
    });
  });
});

describe("localeDir", () => {
  it("is rtl only for Arabic", () => {
    expect(localeDir("ar")).toBe("rtl");
    expect(localeDir("fr")).toBe("ltr");
    expect(localeDir("pt")).toBe("ltr");
  });
});
