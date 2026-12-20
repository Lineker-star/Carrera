import "server-only";
import { scrubPii } from "./pii";

export const CV_MAX_BYTES = 5 * 1024 * 1024;
export const CV_MAX_CHARS = 14_000;

const PDF = "application/pdf";
const DOCX =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type CvKind = "pdf" | "docx";

/** Detects the format from the file signature (never trusts the client MIME type alone). */
export function detectCvKind(
  buf: Uint8Array,
  mime: string,
  name: string,
): CvKind | null {
  const head = Buffer.from(buf.slice(0, 5)).toString("latin1");
  if (head.startsWith("%PDF-")) return "pdf";
  if (
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    (mime === DOCX || /\.docx$/i.test(name))
  )
    return "docx";
  if (mime === PDF && head.startsWith("%PDF")) return "pdf";
  return null;
}

/** Plain text from a PDF or DOCX. Throws `cv_unreadable` when no text can be extracted. */
export async function extractCvText(
  buf: Buffer,
  kind: CvKind,
): Promise<string> {
  let text = "";
  if (kind === "pdf") {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: new Uint8Array(buf) });
    try {
      text = (await parser.getText()).text;
    } finally {
      await parser.destroy();
    }
  } else {
    const mammoth = await import("mammoth");
    text = (await mammoth.extractRawText({ buffer: buf })).value;
  }
  text = text
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (text.length < 40) throw new Error("cv_unreadable");
  return text;
}

/** Text that is sent to the model: contact details removed, length capped. */
export function cvPromptText(text: string): string {
  return scrubPii(text).slice(0, CV_MAX_CHARS);
}
