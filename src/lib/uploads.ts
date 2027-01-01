import {
  detectDocumentKind,
  detectImageKind,
  detectVerificationKind,
  IMAGE_MIME,
  MAX_CV_BYTES,
  MAX_VERIFICATION_BYTES,
  MIME_BY_KIND,
  VERIFICATION_MIME,
} from "./files";

/** Enough bytes to recognise every accepted type. */
export const SNIFF_BYTES = 16;
const MB = 1024 * 1024;

function detectMedia(b: Uint8Array): string | null {
  const at = (sig: number[], off = 0) => sig.every((x, i) => b[off + i] === x);
  if (at([0x66, 0x74, 0x79, 0x70], 4)) return "video/mp4"; // ftyp
  if (at([0x1a, 0x45, 0xdf, 0xa3])) return "video/webm";
  if (at([0x49, 0x44, 0x33]) || (b[0] === 0xff && (b[1]! & 0xe0) === 0xe0))
    return "audio/mpeg";
  if (at([0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  return null;
}

/**
 * Files the browser sends straight to storage. Vercel refuses request bodies above 4.5 MB, so they
 * cannot pass through a server action. `detect` gives the real type from the first bytes, or null.
 */
export const UPLOADS = {
  cv: {
    bucket: "documents",
    maxBytes: MAX_CV_BYTES,
    detect: (b: Uint8Array) => {
      const kind = detectDocumentKind(b);
      return kind && MIME_BY_KIND[kind];
    },
  },
  submission: {
    bucket: "submissions",
    maxBytes: 10 * MB,
    detect: (b: Uint8Array) => {
      const doc = detectDocumentKind(b);
      if (doc) return MIME_BY_KIND[doc];
      const img = detectImageKind(b);
      return img && img !== "webp" ? IMAGE_MIME[img] : null;
    },
  },
  verification: {
    bucket: "verification-docs",
    maxBytes: MAX_VERIFICATION_BYTES,
    detect: (b: Uint8Array) => {
      const kind = detectVerificationKind(b);
      return kind && VERIFICATION_MIME[kind];
    },
  },
  lesson: { bucket: "course-media", maxBytes: 50 * MB, detect: detectMedia },
} as const satisfies Record<
  string,
  {
    bucket: string;
    maxBytes: number;
    detect: (b: Uint8Array) => string | null;
  }
>;

export type UploadKind = keyof typeof UPLOADS;

/** True when the path is one the upload helper makes, directly inside `folder`. */
export function isUploadPath(path: string, folder: string): boolean {
  if (!path.startsWith(`${folder}/`)) return false;
  return /^[0-9a-f-]{36}-[A-Za-z0-9_-][A-Za-z0-9._-]{0,79}$/.test(
    path.slice(folder.length + 1),
  );
}
