/** Client-side hint only (never a security check): does the browser hold a Supabase auth cookie? */
export function hasSessionHint(): boolean {
  if (typeof document === "undefined") return false;
  return /(?:^|;\s*)sb-[^=;]*-auth-token/.test(document.cookie);
}
