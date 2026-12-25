/** Pure helpers for the native-style mobile chrome (tab bar, app bar). */

const SECTION_KEYS = [
  "dashboard",
  "jobs",
  "learn",
  "network",
  "gigs",
  "hub",
  "assistant",
  "passport",
  "settings",
  "messages",
  "notifications",
  "applications",
  "search",
  "plus",
  "orders",
  "studio",
] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

/** First path segment when it is a known section (pathname has no locale prefix). */
export function sectionOf(pathname: string): SectionKey | null {
  const first = pathname.split("/").filter(Boolean)[0];
  return (SECTION_KEYS as readonly string[]).includes(first ?? "")
    ? (first as SectionKey)
    : null;
}

/** A page deeper than a section root shows a back arrow in the app bar. */
export function isNestedPath(pathname: string): boolean {
  return pathname.split("/").filter(Boolean).length > 1;
}

/** Where "back" goes when there is no history to pop (deep link, push tap). */
export function parentPath(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length <= 1) return "/dashboard";
  return `/${parts.slice(0, -1).join("/")}`;
}

/** Which bottom tab owns a path; everything else lives under "more". */
export type TabKey = "home" | "jobs" | "learn" | "network" | "more";
export function tabOf(pathname: string): TabKey {
  const s = sectionOf(pathname);
  if (s === "dashboard") return "home";
  if (s === "jobs") return "jobs";
  if (s === "learn") return "learn";
  if (s === "network") return "network";
  return "more";
}
