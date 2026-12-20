// SMS provider adapters for the Supabase "Send SMS" auth hook (MASTER_SPEC §10).
// Pure TypeScript (only `fetch`) so it is unit-tested from Vitest as well.

export type SmsMessage = { to: string; body: string };

export interface SmsAdapter {
  name: string;
  send(message: SmsMessage): Promise<void>;
}

export type AdapterEnv = {
  SMS_PROVIDER?: string;
  SMS_GATEWAY_URL?: string;
  SMS_GATEWAY_USER?: string;
  SMS_GATEWAY_TOKEN?: string;
};

/** Dev adapter: logs the message. Never use in production (logs the OTP). */
export function consoleAdapter(
  log: (line: string) => void = console.log,
): SmsAdapter {
  return {
    name: "console",
    async send({ to, body }) {
      log(`[send-sms:console] to=${to} body=${body}`);
    },
  };
}

/**
 * Android SMS gateway adapter (pilot). Speaks the "SMS Gateway for Android"
 * local/cloud server API: POST {url}/messages with Basic auth
 * { message, phoneNumbers: [...] }.
 */
export function androidGatewayAdapter(
  env: AdapterEnv,
  fetchImpl: typeof fetch = fetch,
): SmsAdapter {
  const url = env.SMS_GATEWAY_URL;
  const user = env.SMS_GATEWAY_USER;
  const token = env.SMS_GATEWAY_TOKEN;
  if (!url || !user || !token) {
    throw new Error(
      "android_gateway requires SMS_GATEWAY_URL, SMS_GATEWAY_USER and SMS_GATEWAY_TOKEN",
    );
  }
  return {
    name: "android_gateway",
    async send({ to, body }) {
      const res = await fetchImpl(`${url.replace(/\/$/, "")}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${btoa(`${user}:${token}`)}`,
        },
        body: JSON.stringify({ message: body, phoneNumbers: [to] }),
      });
      if (!res.ok) {
        throw new Error(`android_gateway responded ${res.status}`);
      }
    },
  };
}

export function selectAdapter(
  env: AdapterEnv,
  fetchImpl: typeof fetch = fetch,
): SmsAdapter {
  switch (env.SMS_PROVIDER ?? "console") {
    case "console":
      return consoleAdapter();
    case "android_gateway":
      return androidGatewayAdapter(env, fetchImpl);
    default:
      throw new Error(
        `Unsupported SMS_PROVIDER "${env.SMS_PROVIDER}" (twilio, africastalking and orange_sms adapters are added when contracted)`,
      );
  }
}
