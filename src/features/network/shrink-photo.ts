import {
  fitWithin,
  MAX_PHOTO_EDGE,
  MAX_POST_PHOTO_BYTES,
} from "@/lib/post-media";

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));

/**
 * Redraws a photo smaller, in the browser, before it is sent. Saves mobile data and drops the hidden
 * camera details (such as the GPS position) that the original file carries. Null when unreadable.
 */
export async function shrinkPhoto(
  file: File,
): Promise<{ blob: Blob; width: number; height: number } | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
  try {
    for (const [edge, quality] of [
      [MAX_PHOTO_EDGE, 0.8],
      [1280, 0.7],
      [960, 0.6],
    ] as const) {
      const size = fitWithin(bitmap.width, bitmap.height, edge);
      const canvas = document.createElement("canvas");
      canvas.width = size.width;
      canvas.height = size.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, size.width, size.height);
      ctx.drawImage(bitmap, 0, 0, size.width, size.height);
      let blob = await encode(canvas, "image/webp", quality);
      // browsers that cannot write WebP silently return PNG
      if (blob?.type !== "image/webp")
        blob = await encode(canvas, "image/jpeg", quality);
      if (blob && blob.size <= MAX_POST_PHOTO_BYTES) return { blob, ...size };
    }
    return null;
  } finally {
    bitmap.close();
  }
}
