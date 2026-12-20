// @vitest-environment node
import { describe, expect, it } from "vitest";
import { distinctId } from "@/server/analytics/forward";
import { isLite } from "@/lib/lite";

describe("analytics pseudonyms", () => {
  const id = "11111111-2222-3333-4444-555555555555";

  it("never exposes the user id and is stable for the same salt", () => {
    const a = distinctId(id, "salt-salt-salt-salt");
    expect(a).not.toContain(id.slice(0, 8));
    expect(a).toHaveLength(32);
    expect(distinctId(id, "salt-salt-salt-salt")).toBe(a);
  });

  it("changes with the salt so ids cannot be correlated across environments", () => {
    expect(distinctId(id, "salt-salt-salt-salt")).not.toBe(
      distinctId(id, "other-salt-other-salt"),
    );
  });
});

describe("lite mode", () => {
  it("honours an explicit choice over the Save-Data hint", () => {
    expect(isLite("1", null)).toBe(true);
    expect(isLite("0", "on")).toBe(false);
  });
  it("turns on automatically when the browser asks to save data", () => {
    expect(isLite(undefined, "on")).toBe(true);
    expect(isLite(undefined, null)).toBe(false);
  });
});
