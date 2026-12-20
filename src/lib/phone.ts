import { parsePhoneNumberFromString } from "libphonenumber-js/min";

/** Normalises user input to E.164 (default country Cameroon, +237). */
export function normalizePhone(input: string): string | null {
  const parsed = parsePhoneNumberFromString(input.trim(), "CM");
  return parsed?.isValid() ? parsed.number : null;
}

/** "+237699000001" -> "+237 6•• ••• •01" (for display only). */
export function maskPhone(e164: string): string {
  if (e164.length < 7) return e164;
  return `${e164.slice(0, 4)} ${"•".repeat(Math.max(e164.length - 7, 2))} ${e164.slice(-2)}`;
}

/**
 * Mobile-money operator of a Cameroonian number (E.164), from the national prefix.
 * MTN: 67x, 650–654, 680–684. Orange: 69x, 655–659, 685–689. Others (Camtel 242/222, Nexttel 66x) are not supported.
 */
export function cameroonOperator(
  e164: string,
): "mtn_momo" | "orange_money" | null {
  const m = /^\+2376(\d)(\d)\d{6}$/.exec(e164);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (a === 7) return "mtn_momo";
  if (a === 9) return "orange_money";
  if (a === 5) return b <= 4 ? "mtn_momo" : "orange_money";
  if (a === 8) return b <= 4 ? "mtn_momo" : "orange_money";
  return null;
}
