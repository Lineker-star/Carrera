import { shrinkPhoto } from "@/features/network/shrink-photo";
import { IMAGE_EXT, IMAGE_MIME, sanitizeFilename } from "@/lib/files";
import { detectMessageFile, MAX_MESSAGE_FILE_BYTES } from "@/lib/message-files";
import { fail, ok, type ActionResult } from "@/lib/result";
import { SNIFF_BYTES } from "@/lib/uploads";

export type ReadyFile = {
  blob: Blob;
  name: string;
  ext: string;
  mime: string;
};

/** Checks a chosen file by its content; photos are shrunk, which also drops their GPS position. */
export async function prepareMessageFile(
  file: File,
): Promise<ActionResult<ReadyFile>> {
  const head = new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer());
  const type = detectMessageFile(head);
  if (!type) return fail("file_type", "Unsupported file type");
  const name = sanitizeFilename(file.name);
  if (type.image) {
    const small = await shrinkPhoto(file);
    if (!small) return fail("file_type", "Unreadable image");
    const kind = small.blob.type === IMAGE_MIME.webp ? "webp" : "jpeg";
    const ext = IMAGE_EXT[kind];
    return ok({
      blob: small.blob,
      name: `${name.replace(/\.[^.]*$/, "")}.${ext}`,
      ext,
      mime: IMAGE_MIME[kind],
    });
  }
  if (file.size > MAX_MESSAGE_FILE_BYTES)
    return fail("file_too_large", "File too large");
  return ok({ blob: file, name, ext: type.ext, mime: type.mime });
}
