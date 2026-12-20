/** Only same-origin relative paths are allowed as post-login destinations. */
export function safeNext(
  next: string | null | undefined,
  fallback = "/settings",
): string {
  if (!next) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return fallback;
  }
  return next;
}
