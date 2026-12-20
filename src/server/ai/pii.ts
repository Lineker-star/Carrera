/** Removes e-mail addresses, phone numbers and long digit runs before text is sent to a model (spec 11.2). */
export function scrubPii(text: string): string {
  return (
    text
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
      .replace(/(?:\+|00)\d[\d\s().-]{7,}\d/g, "[phone]")
      // Cameroon mobile numbers (9 digits starting with 6, optional separators); never matches year ranges
      .replace(/\b6[\s.-]?\d{2}(?:[\s.-]?\d{2}){3}\b/g, "[phone]")
      .replace(/\b\d{9,}\b/g, "[number]")
  );
}
