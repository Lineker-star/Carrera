/** Bump when the legal texts change in a way users must re-accept. */
export const LEGAL_VERSION = "2026-12";

export const LEGAL_DOCS = [
  "terms",
  "privacy",
  "cookies",
  "employers",
  "community",
] as const;
export type LegalDoc = (typeof LEGAL_DOCS)[number];
