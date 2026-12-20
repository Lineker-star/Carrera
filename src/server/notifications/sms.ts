import "server-only";
import { selectAdapter } from "../../../supabase/functions/send-sms/adapters";
import { serverEnv } from "../env";

/** SMS is on only with a real provider (the console adapter would log message bodies). */
export function smsConfigured(): boolean {
  const e = serverEnv();
  return Boolean(
    e.SMS_PROVIDER &&
    e.SMS_PROVIDER !== "console" &&
    e.SMS_GATEWAY_URL &&
    e.SMS_GATEWAY_USER &&
    e.SMS_GATEWAY_TOKEN,
  );
}

export async function sendSms(to: string, body: string): Promise<boolean> {
  const e = serverEnv();
  try {
    await selectAdapter({
      SMS_PROVIDER: e.SMS_PROVIDER,
      SMS_GATEWAY_URL: e.SMS_GATEWAY_URL,
      SMS_GATEWAY_USER: e.SMS_GATEWAY_USER,
      SMS_GATEWAY_TOKEN: e.SMS_GATEWAY_TOKEN,
    }).send({ to: to.startsWith("+") ? to : `+${to}`, body });
    return true;
  } catch {
    return false;
  }
}
