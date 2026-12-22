import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyWhatsappSignature } from "@/lib/whatsapp-signature";
import { jobsText, parseBotCommand, stopText } from "@/server/bot/commands";

describe("parseBotCommand", () => {
  it("understands French and English keywords", () => {
    expect(parseBotCommand("EMPLOIS Douala")).toEqual({
      type: "jobs",
      query: "douala",
    });
    expect(parseBotCommand(" jobs  marketing manager ")).toEqual({
      type: "jobs",
      query: "marketing manager",
    });
    expect(parseBotCommand("Arrêt")).toEqual({ type: "stop" });
    expect(parseBotCommand("STOP")).toEqual({ type: "stop" });
    expect(parseBotCommand("aide")).toEqual({ type: "help" });
    expect(parseBotCommand("")).toEqual({ type: "help" });
    expect(parseBotCommand("blah")).toEqual({ type: "unknown" });
  });
  it("formats replies", () => {
    expect(jobsText("en", [], "https://x.test")).toMatch(/No jobs/);
    const t = jobsText(
      "fr",
      [{ id: "1", title: "Comptable", city: "Douala", org: "ACME" }],
      "https://x.test/",
    );
    expect(t).toContain("https://x.test/fr/j/1");
    expect(stopText("en", false)).toMatch(/No Carreraa account/);
  });
});

describe("verifyWhatsappSignature", () => {
  const body = '{"entry":[]}';
  const sig = `sha256=${createHmac("sha256", "s3cret-s3cret").update(body).digest("hex")}`;
  it("accepts a valid signature only", () => {
    expect(verifyWhatsappSignature(body, sig, "s3cret-s3cret")).toBe(true);
    expect(verifyWhatsappSignature(body + " ", sig, "s3cret-s3cret")).toBe(
      false,
    );
    expect(verifyWhatsappSignature(body, null, "s3cret-s3cret")).toBe(false);
    expect(verifyWhatsappSignature(body, "sha256=abc", "s3cret-s3cret")).toBe(
      false,
    );
    expect(verifyWhatsappSignature(body, sig, "other-secret-x")).toBe(false);
  });
});
