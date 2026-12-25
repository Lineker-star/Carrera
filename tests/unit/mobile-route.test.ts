import { describe, expect, it } from "vitest";
import { isNestedPath, parentPath, sectionOf, tabOf } from "@/lib/mobile-route";

describe("mobile route helpers", () => {
  it("maps paths to bottom tabs", () => {
    expect(tabOf("/dashboard")).toBe("home");
    expect(tabOf("/jobs/abc")).toBe("jobs");
    expect(tabOf("/learn")).toBe("learn");
    expect(tabOf("/network/p/1")).toBe("network");
    expect(tabOf("/passport")).toBe("more");
    expect(tabOf("/messages/9")).toBe("more");
  });
  it("detects section and nesting", () => {
    expect(sectionOf("/gigs/12")).toBe("gigs");
    expect(sectionOf("/nope")).toBeNull();
    expect(isNestedPath("/jobs")).toBe(false);
    expect(isNestedPath("/jobs/abc")).toBe(true);
  });
  it("computes the parent for back navigation", () => {
    expect(parentPath("/jobs/abc")).toBe("/jobs");
    expect(parentPath("/settings/notifications")).toBe("/settings");
    expect(parentPath("/jobs")).toBe("/dashboard");
  });
});
