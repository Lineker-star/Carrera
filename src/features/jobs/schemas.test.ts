import { describe, expect, it } from "vitest";
import { buildIcs, parseJobSearch, toRpcFilters } from "./schemas";

describe("parseJobSearch", () => {
  it("keeps only known types, workplaces and sorts", () => {
    const p = parseJobSearch({
      types: ["full_time", "bogus"],
      workplaces: "remote",
      sort: "nonsense",
      skill_ids: ["not-a-uuid"],
    });
    expect(p.types).toEqual(["full_time"]);
    expect(p.workplaces).toEqual(["remote"]);
    expect(p.sort).toBeUndefined();
    expect(p.skill_ids ?? []).toEqual([]);
  });

  it("builds RPC filters without empty values", () => {
    const f = toRpcFilters(parseJobSearch({ city: "Douala" }));
    expect(f).toEqual({ city: "Douala" });
  });
});

describe("buildIcs", () => {
  it("creates a UTC calendar event with the right duration", () => {
    const ics = buildIcs({
      uid: "abc",
      start: new Date("2026-12-24T09:00:00Z"),
      minutes: 45,
      title: "Interview",
      description: "Bring ID",
      location: null,
    });
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("DTSTART:20261224T090000Z");
    expect(ics).toContain("DTEND:20261224T094500Z");
    expect(ics).toContain("SUMMARY:Interview");
  });
});
