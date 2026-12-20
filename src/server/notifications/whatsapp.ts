import "server-only";
import { serverEnv } from "../env";

const GRAPH = "https://graph.facebook.com/v21.0";

export function whatsappConfigured(): boolean {
  const e = serverEnv();
  return Boolean(e.WHATSAPP_TOKEN && e.WHATSAPP_PHONE_NUMBER_ID);
}

/** Pure payload builders (unit-tested). */
export function textPayload(to: string, body: string) {
  return {
    messaging_product: "whatsapp",
    to: to.replace(/\D/g, ""),
    type: "text",
    text: { body, preview_url: true },
  };
}
export function templatePayload(
  to: string,
  template: string,
  language: string,
  params: string[],
) {
  return {
    messaging_product: "whatsapp",
    to: to.replace(/\D/g, ""),
    type: "template",
    template: {
      name: template,
      language: { code: language },
      components: [
        {
          type: "body",
          parameters: params.map((text) => ({ type: "text", text })),
        },
      ],
    },
  };
}

async function post(payload: unknown): Promise<"sent" | "retry" | "failed"> {
  const e = serverEnv();
  if (!e.WHATSAPP_TOKEN || !e.WHATSAPP_PHONE_NUMBER_ID) return "failed";
  try {
    const res = await fetch(`${GRAPH}/${e.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${e.WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });
    if (res.ok) return "sent";
    return res.status >= 500 || res.status === 429 ? "retry" : "failed";
  } catch {
    return "retry";
  }
}

/** Replies inside the 24h customer-service window (free-form text). */
export const replyWhatsapp = (to: string, body: string) =>
  post(textPayload(to, body));

/** Outbound notification: approved template when configured, free-form text otherwise. */
export function notifyWhatsapp(
  to: string,
  locale: "en" | "fr",
  title: string,
  body: string,
  url: string,
) {
  const tpl = serverEnv().WHATSAPP_TEMPLATE_NAME;
  return post(
    tpl
      ? templatePayload(to, tpl, locale, [title, body || "-", url])
      : textPayload(to, `${title}\n${body}\n${url}`.replace(/\n\n/g, "\n")),
  );
}
