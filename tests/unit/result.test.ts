import { describe, expect, it } from "vitest";
import { fail, ok } from "@/lib/result";

describe("ActionResult helpers", () => {
  it("wraps data in an ok result", () => {
    expect(ok({ id: 1 })).toEqual({ ok: true, data: { id: 1 } });
  });

  it("wraps an error in a failed result", () => {
    expect(fail("unauthorized", "Sign in required")).toEqual({
      ok: false,
      error: { code: "unauthorized", message: "Sign in required" },
    });
  });
});
