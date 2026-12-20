import {
  createPrivateKey,
  createPublicKey,
  randomInt,
  sign,
  verify,
} from "node:crypto";

/** Deterministic JSON: object keys sorted recursively, no whitespace. */
export function canonicalize(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonicalize(obj[k])}`)
    .join(",")}}`;
}

const b64url = (b: Buffer) => b.toString("base64url");

function privateKey(b64: string) {
  return createPrivateKey({
    key: Buffer.from(b64, "base64"),
    format: "der",
    type: "pkcs8",
  });
}

export function publicKeyFromPrivate(privateB64: string) {
  return createPublicKey(privateKey(privateB64));
}

/** Ed25519 detached signature (base64url) over the canonical payload. */
export function signPayload(payload: unknown, privateB64: string): string {
  return b64url(
    sign(null, Buffer.from(canonicalize(payload)), privateKey(privateB64)),
  );
}

export function verifyPayload(
  payload: unknown,
  signature: string,
  privateB64: string,
): boolean {
  try {
    return verify(
      null,
      Buffer.from(canonicalize(payload)),
      publicKeyFromPrivate(privateB64),
      Buffer.from(signature, "base64url"),
    );
  } catch {
    return false;
  }
}

/** Public key as JWK so third parties can verify without our servers (`/.well-known/carrera-keys.json`). */
export function publicJwk(privateB64: string) {
  return publicKeyFromPrivate(privateB64).export({ format: "jwk" });
}

// No 0/O/1/I to keep codes readable over the phone / WhatsApp.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function generateVerificationCode(): string {
  const part = () =>
    Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(
      "",
    );
  return `CRR-${part()}-${part()}`;
}

export type CredentialPayloadInput = {
  siteUrl: string;
  code: string;
  keyId: string;
  type: "course_certificate" | "assessment_badge" | "org_attestation";
  title: { en: string; fr: string };
  holderId: string;
  holderName: string;
  issuerName: string;
  issuerId?: string | null;
  issuedAt: Date;
  expiresAt?: Date | null;
};

/** W3C-VC-shaped body (data model v2 vocabulary). */
export function buildPayload(i: CredentialPayloadInput) {
  return {
    "@context": ["https://www.w3.org/ns/credentials/v2"],
    id: `${i.siteUrl}/verify/${i.code}`,
    type: ["VerifiableCredential", "CarreraCredential", i.type],
    issuer: {
      id: i.issuerId ? `carrera:org:${i.issuerId}` : "carrera:platform",
      name: i.issuerName,
    },
    validFrom: i.issuedAt.toISOString(),
    validUntil: i.expiresAt ? i.expiresAt.toISOString() : undefined,
    credentialSubject: {
      id: `carrera:user:${i.holderId}`,
      name: i.holderName,
      achievement: { name: i.title },
    },
    proofKeyId: i.keyId,
  };
}

/** LinkedIn "Add to profile" certification URL. */
export function linkedInCertUrl(i: {
  name: string;
  organization: string;
  issuedAt: Date;
  certUrl: string;
  certId: string;
}) {
  const q = new URLSearchParams({
    startTask: "CERTIFICATION_NAME",
    name: i.name,
    organizationName: i.organization,
    issueYear: String(i.issuedAt.getUTCFullYear()),
    issueMonth: String(i.issuedAt.getUTCMonth() + 1),
    certUrl: i.certUrl,
    certId: i.certId,
  });
  return `https://www.linkedin.com/profile/add?${q.toString()}`;
}
