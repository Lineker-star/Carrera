import {
  detectDocumentKind,
  detectImageKind,
  IMAGE_EXT,
  IMAGE_MIME,
  MIME_BY_KIND,
} from "./files";

export const MESSAGE_FILES_BUCKET = "message-files";
/** Same ceiling as the bucket. The browser sends the file straight to storage. */
export const MAX_MESSAGE_FILE_BYTES = 10 * 1024 * 1024;
/** Enough bytes to recognise every accepted type. */
export const SNIFF_BYTES = 16;

export type MessageFileType = { ext: string; mime: string; image: boolean };

/** Real type of a file from its first bytes: PDF, DOCX, JPEG, PNG or WebP. */
export function detectMessageFile(bytes: Uint8Array): MessageFileType | null {
  const doc = detectDocumentKind(bytes);
  if (doc) return { ext: doc, mime: MIME_BY_KIND[doc], image: false };
  const img = detectImageKind(bytes);
  if (img) return { ext: IMAGE_EXT[img], mime: IMAGE_MIME[img], image: true };
  return null;
}
