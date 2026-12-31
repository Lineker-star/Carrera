import { describe, expect, it } from "vitest";
import {
  mentionAtCaret,
  mentionedHandles,
  splitMentions,
} from "@/lib/mentions";
import { detectMessageFile } from "@/lib/message-files";

describe("mentions", () => {
  it("finds each handle once and ignores e-mails and links", () => {
    expect(mentionedHandles("Hi @Rep-A-T, (@bob_1) and @rep-a-t!")).toEqual([
      "rep-a-t",
      "bob_1",
    ]);
    expect(
      mentionedHandles("me@example.com https://x.cm/@someone @ab"),
    ).toEqual([]);
  });
  it("links only known handles and keeps the text unchanged", () => {
    const text = "Thanks @bob_1 and @ghost.";
    const parts = splitMentions(text, ["bob_1"]);
    expect(parts).toEqual([
      { text: "Thanks " },
      { text: "@bob_1", handle: "bob_1" },
      { text: " and @ghost." },
    ]);
    expect(parts.map((p) => p.text).join("")).toBe(text);
  });
  it("detects the name being typed at the caret", () => {
    expect(mentionAtCaret("Hello @al and", 9)).toEqual({
      query: "al",
      start: 6,
    });
    expect(mentionAtCaret("Hello @al and", 13)).toBeNull();
    expect(mentionAtCaret("me@al", 5)).toBeNull();
  });
});

describe("detectMessageFile", () => {
  it("accepts documents and photos by content only", () => {
    const enc = (s: string) => new TextEncoder().encode(s);
    expect(detectMessageFile(enc("%PDF-1.7"))?.ext).toBe("pdf");
    expect(
      detectMessageFile(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])),
    ).toMatchObject({ ext: "jpg", image: true });
    expect(detectMessageFile(enc("<html><script>"))).toBeNull();
    expect(detectMessageFile(new Uint8Array([0x4d, 0x5a]))).toBeNull();
  });
});
