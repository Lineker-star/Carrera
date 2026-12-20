import "server-only";
import {
  buildPayload,
  generateVerificationCode,
  signPayload,
} from "@/lib/credentials";
import { publicEnv } from "@/lib/env";
import { fail, ok, type ActionResult } from "@/lib/result";
import { createAdminClient } from "../admin/client";
import { serverEnv } from "../env";

export type IssueInput = {
  userId: string;
  type: "course_certificate" | "assessment_badge" | "org_attestation";
  title: { en: string; fr: string };
  issuerName: string;
  issuerOrgId?: string | null;
  expiresAt?: Date | null;
  /** Idempotency: one credential per (user, type, sourceRef). */
  sourceRef?: string | null;
};

/** Signs and stores a credential with the platform Ed25519 key. Caller must authorize first. */
export async function issueCredential(
  input: IssueInput,
): Promise<ActionResult<{ code: string }>> {
  const env = serverEnv();
  if (!env.CREDENTIAL_SIGNING_KEY)
    return fail("signing_unavailable", "Signing key is not configured");
  const admin = createAdminClient();

  if (input.sourceRef) {
    const { data: existing } = await admin
      .from("credentials")
      .select("verification_code")
      .eq("user_id", input.userId)
      .eq("type", input.type)
      .eq("source_ref", input.sourceRef)
      .maybeSingle();
    if (existing) return ok({ code: existing.verification_code });
  }

  const { data: holder } = await admin
    .from("profiles")
    .select("full_name")
    .eq("id", input.userId)
    .single();
  const issuedAt = new Date();
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateVerificationCode();
    const payload = buildPayload({
      siteUrl: publicEnv().NEXT_PUBLIC_SITE_URL,
      code,
      keyId: env.CREDENTIAL_KEY_ID,
      type: input.type,
      title: input.title,
      holderId: input.userId,
      holderName: holder?.full_name ?? "",
      issuerName: input.issuerName,
      issuerId: input.issuerOrgId,
      issuedAt,
      expiresAt: input.expiresAt,
    });
    const { error } = await admin.from("credentials").insert({
      user_id: input.userId,
      type: input.type,
      title: input.title,
      issuer_org_id: input.issuerOrgId ?? null,
      issuer_name: input.issuerName,
      issued_at: issuedAt.toISOString(),
      expires_at: input.expiresAt?.toISOString() ?? null,
      verification_code: code,
      payload,
      signature: signPayload(payload, env.CREDENTIAL_SIGNING_KEY),
      key_id: env.CREDENTIAL_KEY_ID,
      source_ref: input.sourceRef ?? null,
    });
    if (!error) return ok({ code });
    if (error.code !== "23505") return fail("unknown", error.message);
  }
  return fail("unknown", "Could not allocate a verification code");
}
