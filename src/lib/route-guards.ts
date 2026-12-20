import { routing } from "@/i18n/routing";

export type PathKind = "public" | "protected" | "auth";

/** Route groups that require a signed-in user (MASTER_SPEC §7). */
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/passport",
  "/learn",
  "/jobs",
  "/applications",
  "/messages",
  "/assistant",
  "/settings",
  "/notifications",
  "/org",
  "/onboarding",
  "/invite",
  "/cohort-invite",
  "/studio",
  "/admin",
];

/** Exact matches: `/verify/[code]` is the public credential page (Phase 4). */
const AUTH_PATHS = ["/sign-in", "/verify"];

export function splitLocale(pathname: string): {
  locale: string;
  path: string;
} {
  const [, first, ...rest] = pathname.split("/");
  if ((routing.locales as readonly string[]).includes(first)) {
    return { locale: first, path: "/" + rest.join("/") };
  }
  return { locale: routing.defaultLocale, path: pathname };
}

const matches = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

export function classifyPath(path: string): PathKind {
  if (PROTECTED_PREFIXES.some((p) => matches(path, p))) return "protected";
  if (AUTH_PATHS.includes(path)) return "auth";
  return "public";
}
