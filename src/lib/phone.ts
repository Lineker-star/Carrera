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
