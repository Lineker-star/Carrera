import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buildPayload,
  canonicalize,
  generateVerificationCode,
  linkedInCertUrl,
  signPayload,
  verifyPayload,
} from "@/lib/credentials";

const key = generateKeyPairSync("ed25519")
  .privateKey.export({ type: "pkcs8", format: "der" })
  .toString("base64");
const other = generateKeyPairSync("ed25519")
  .privateKey.export({ type: "pkcs8", format: "der" })
  .toString("base64");

const payload = () =>
  buildPayload({
    siteUrl: "https://carrera.test",
    code: "CRR-ABCD-2345",
    keyId: "k1",
    type: "org_attestation",
    title: { en: "Welding", fr: "Soudure" },
    holderId: "u1",
    holderName: "Alice",
    issuerName: "ENSET",
    issuedAt: new Date("2026-01-01T00:00:00Z"),
  });

describe("credential signing", () => {
  it("canonicalizes key order and drops undefined", () => {
    expect(
      canonicalize({ b: 1, a: { d: [2, { z: 1, y: undefined }], c: null } }),
    ).toBe('{"a":{"c":null,"d":[2,{"z":1}]},"b":1}');
  });

  it("verifies a genuine credential", () => {
    const p = payload();
    expect(verifyPayload(p, signPayload(p, key), key)).toBe(true);
  });

  it("survives a JSON round-trip through the database (key order may change)", () => {
    const p = payload();
    const sig = signPayload(p, key);
    const reorder = (v: unknown): unknown =>
      Array.isArray(v)
        ? v.map(reorder)
        : v && typeof v === "object"
          ? Object.fromEntries(
              Object.entries(v)
                .reverse()
                .map(([k, x]) => [k, reorder(x)]),
            )
          : v;
    const stored = JSON.parse(JSON.stringify(reorder(p)));
    expect(verifyPayload(stored, sig, key)).toBe(true);
  });

  it("rejects a tampered payload", () => {
    const p = payload();
    const sig = signPayload(p, key);
    const tampered = {
      ...p,
      credentialSubject: { ...p.credentialSubject, name: "Mallory" },
    };
    expect(verifyPayload(tampered, sig, key)).toBe(false);
  });

  it("rejects a signature from another key and garbage signatures", () => {
    const p = payload();
    expect(verifyPayload(p, signPayload(p, other), key)).toBe(false);
    expect(verifyPayload(p, "not-a-signature", key)).toBe(false);
  });

  it("generates readable unique codes", () => {
    const codes = new Set(
      Array.from({ length: 200 }, generateVerificationCode),
    );
    expect(codes.size).toBe(200);
    for (const c of codes)
      expect(c).toMatch(/^CRR-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  });

  it("builds a LinkedIn add-certification URL", () => {
    const url = linkedInCertUrl({
      name: "Welding",
      organization: "ENSET",
      issuedAt: new Date("2026-03-05T00:00:00Z"),
      certUrl: "https://carrera.test/verify/X",
      certId: "X",
    });
    expect(url).toContain("startTask=CERTIFICATION_NAME");
    expect(url).toContain("issueMonth=3");
  });
});
