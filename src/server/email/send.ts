import "server-only";
import { render } from "@react-email/render";
import type { ReactElement } from "react";
import { serverEnv } from "../env";

export type EmailAttachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
};

export type SendResult =
  { ok: true } | { ok: false; retryable: boolean; error: string };

export function emailConfigured(): boolean {
  return Boolean(serverEnv().RESEND_API_KEY);
}

/** Sends one email through Resend. `idempotencyKey` makes retries safe. */
export async function sendEmail(input: {
  to: string;
  subject: string;
  react: ReactElement;
  attachments?: EmailAttachment[];
  unsubscribeUrl?: string;
  idempotencyKey: string;
  /** Overrides the default sender (EMAIL_FROM). */
  from?: string;
}): Promise<SendResult> {
  const env = serverEnv();
  if (!env.RESEND_API_KEY)
    return { ok: false, retryable: false, error: "not_configured" };
  const [html, text] = await Promise.all([
    render(input.react),
    render(input.react, { plainText: true }),
  ]);
  let res: Response;
  try {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": input.idempotencyKey,
      },
      body: JSON.stringify({
        from: input.from ?? env.EMAIL_FROM,
        to: [input.to],
        subject: input.subject,
        html,
        text,
        headers: input.unsubscribeUrl
          ? { "List-Unsubscribe": `<${input.unsubscribeUrl}>` }
          : undefined,
        attachments: input.attachments?.map((a) => ({
          filename: a.filename,
          content: a.content.toString("base64"),
        })),
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return { ok: false, retryable: true, error: "unreachable" };
  }
  if (res.ok) return { ok: true };
  return {
    ok: false,
    retryable: res.status >= 500 || res.status === 429,
    error: `resend_${res.status}`,
  };
}
