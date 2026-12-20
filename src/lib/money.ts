/** Currencies without a minor unit: stored amounts are already whole units (XAF, XOF). */
const ZERO_DECIMAL = new Set(["XAF", "XOF"]);

/** Integer minor units -> the number to hand to Intl.NumberFormat. */
export function minorToMajor(amountMinor: number, currency: string): number {
  return ZERO_DECIMAL.has(currency) ? amountMinor : amountMinor / 100;
}

export function currencyDigits(currency: string): number {
  return ZERO_DECIMAL.has(currency) ? 0 : 2;
}
