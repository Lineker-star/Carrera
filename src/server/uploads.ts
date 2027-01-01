import "server-only";
import { fail, ok, type ActionResult } from "@/lib/result";
import {
  isUploadPath,
  SNIFF_BYTES,
  UPLOADS,
  type UploadKind,
} from "@/lib/uploads";
import type { authedContext } from "./auth/action-context";

export type Ctx = Extract<
  Awaited<ReturnType<typeof authedContext>>,
  { ok: true }
>;

/** First bytes and full size of a stored file, read with the caller's own access. */
export async function readStoredHead(
  ctx: Ctx,
  bucket: string,
  path: string,
): Promise<ActionResult<{ head: Uint8Array; size: number }>> {
  const { data } = await ctx.supabase.storage
    .from(bucket)
    .createSignedUrl(path, 30);
  if (!data) return fail("file_missing", "File not found");
  try {
    const res = await fetch(data.signedUrl, {
      headers: { range: `bytes=0-${SNIFF_BYTES - 1}` },
      cache: "no-store",
    });
    if (!res.ok || !res.body) return fail("file_missing", "File not readable");
    // "bytes 0-15/12345"; without range support the length is the whole file
    const size = Number(
      res.headers.get("content-range")?.split("/")[1] ??
        res.headers.get("content-length"),
    );
    const reader = res.body.getReader();
    const bytes: number[] = [];
    while (bytes.length < SNIFF_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes.push(...value.subarray(0, SNIFF_BYTES - bytes.length));
    }
    await reader.cancel().catch(() => undefined);
    return ok({ head: new Uint8Array(bytes), size: size || 0 });
  } catch {
    return fail("upload_failed", "File check failed");
  }
}

/**
 * Accepts a file the browser already sent to storage: it must sit in `folder` and its content must be
 * an allowed type and size. The name and type sent by a browser prove nothing. Refused files are removed.
 */
export async function acceptUpload(
  ctx: Ctx,
  kind: UploadKind,
  folder: string,
  path: string,
): Promise<ActionResult<{ mime: string; size: number }>> {
  const spec = UPLOADS[kind];
  if (!isUploadPath(path, folder))
    return fail("invalid_document_path", "Unexpected path");
  const res = await readStoredHead(ctx, spec.bucket, path);
  if (!res.ok) return res;
  const mime = spec.detect(res.data.head);
  const bad = !mime
    ? fail("file_type", "Unsupported file type")
    : res.data.size > spec.maxBytes
      ? fail("file_too_large", "File too large")
      : null;
  if (bad) {
    await discardUploads(ctx, kind, [path]);
    return bad;
  }
  return ok({ mime: mime!, size: res.data.size });
}

/** Best effort; the scheduled sweep removes what stays behind. */
export async function discardUploads(
  ctx: Ctx,
  kind: UploadKind,
  paths: string[],
) {
  if (paths.length)
    await ctx.supabase.storage.from(UPLOADS[kind].bucket).remove(paths);
}

/** Saves a CV the member uploaded to their own folder as one of their documents. */
export async function saveCv(
  ctx: Ctx,
  path: string,
): Promise<ActionResult<{ id: string; name: string }>> {
  const accepted = await acceptUpload(ctx, "cv", ctx.user.id, path);
  if (!accepted.ok) return accepted;
  // <user id>/<36-character id>-<name>
  const name = path.slice(ctx.user.id.length + 38);
  const { data, error } = await ctx.supabase
    .from("documents")
    .insert({
      user_id: ctx.user.id,
      kind: "cv",
      storage_path: path,
      original_name: name,
      mime_type: accepted.data.mime,
      size_bytes: accepted.data.size,
    })
    .select("id")
    .single();
  if (error) {
    await discardUploads(ctx, "cv", [path]);
    return fail("unknown", error.message);
  }
  return ok({ id: data.id, name });
}
