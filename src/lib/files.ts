export const MAX_CV_BYTES = 5 * 1024 * 1024;

export type DocumentKind = "pdf" | "docx";

export const MIME_BY_KIND: Record<DocumentKind, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/** Sniff the real type from magic bytes (never trust the client MIME/extension). */
export function detectDocumentKind(bytes: Uint8Array): DocumentKind | null {
  const startsWith = (sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (startsWith([0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf"; // %PDF-
  if (startsWith([0x50, 0x4b, 0x03, 0x04])) return "docx"; // PK.. (OOXML zip)
  return null;
}

/** Keeps a readable base name, strips paths and unsafe characters. */
export function sanitizeFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "file";
  const cleaned = base
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^[._]+/, "")
    .slice(0, 80);
  return cleaned || "file";
}

export type VerificationFileKind = "pdf" | "jpeg" | "png";
export const MAX_VERIFICATION_BYTES = 10 * 1024 * 1024;
export const VERIFICATION_MIME: Record<VerificationFileKind, string> = {
  pdf: "application/pdf",
  jpeg: "image/jpeg",
  png: "image/png",
};

export function detectVerificationKind(
  bytes: Uint8Array,
): VerificationFileKind | null {
  const startsWith = (sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (startsWith([0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf";
  if (startsWith([0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return "png";
  return null;
}
