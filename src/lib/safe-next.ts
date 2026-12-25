/** Only same-origin relative paths are allowed as post-login destinations. */
export function safeNext(
  next: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (!next) return fallback;
  if (
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.includes("\\") ||
    /[\u0000-\u0020\u007f]/.test(next)
  ) {
    return fallback;
  }
  return next;
}
