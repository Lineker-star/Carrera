import { afterEach, describe, expect, it } from "vitest";
import { hasSessionHint } from "@/lib/session-hint";

describe("hasSessionHint", () => {
  afterEach(() => {
    document.cookie = "sb-abc-auth-token=; max-age=0";
  });
  it("is false without a Supabase auth cookie", () => {
    expect(hasSessionHint()).toBe(false);
  });
  it("is true when the auth cookie is present", () => {
    document.cookie = "sb-abc-auth-token=x";
    expect(hasSessionHint()).toBe(true);
  });
  it("ignores unrelated cookies", () => {
    document.cookie = "theme=dark";
    expect(hasSessionHint()).toBe(false);
    document.cookie = "theme=; max-age=0";
  });
});
