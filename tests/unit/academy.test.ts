import { describe, expect, it } from "vitest";
import {
  parseContacts,
  questionSchema,
  slugify,
} from "@/features/academy/schemas";

describe("academy schemas", () => {
  it("slugifies accented titles", () => {
    expect(slugify("Électricité du bâtiment — niveau 1")).toBe(
      "electricite-du-batiment-niveau-1",
    );
  });

  it("validates question answers against options", () => {
    const base = {
      prompt: "Q",
      points: 1,
      explanation: "",
      options: [
        { id: "a", text: "A" },
        { id: "b", text: "B" },
      ],
    };
    expect(
      questionSchema.safeParse({ ...base, kind: "single", answer: "b" })
        .success,
    ).toBe(true);
    expect(
      questionSchema.safeParse({ ...base, kind: "single", answer: "z" })
        .success,
    ).toBe(false);
    expect(
      questionSchema.safeParse({ ...base, kind: "multi", answer: ["a", "b"] })
        .success,
    ).toBe(true);
    expect(
      questionSchema.safeParse({ ...base, kind: "multi", answer: [] }).success,
    ).toBe(false);
    expect(
      questionSchema.safeParse({
        ...base,
        options: [],
        kind: "true_false",
        answer: true,
      }).success,
    ).toBe(true);
    expect(
      questionSchema.safeParse({
        ...base,
        options: [],
        kind: "short",
        answer: ["x"],
      }).success,
    ).toBe(true);
  });

  it("parses CSV contacts", () => {
    const r = parseContacts(
      'email\nA@Test.com\n"+237 699 00 00 01",Alice\n+237699000002;x\nnope\nA@test.com',
    );
    expect(r.emails).toEqual(["a@test.com"]);
    expect(r.phones).toEqual(["+237 699 00 00 01", "+237699000002"]);
    expect(r.invalid).toEqual(["nope"]);
  });
});
