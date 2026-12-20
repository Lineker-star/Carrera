import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { flattenKeys } from "../../scripts/i18n-check.mjs";

describe("i18n message parity", () => {
  it("has identical keys in en.json and fr.json", () => {
    expect(flattenKeys(fr).sort()).toEqual(flattenKeys(en).sort());
  });
});
