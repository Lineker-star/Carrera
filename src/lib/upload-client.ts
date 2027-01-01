import { publicEnv } from "@/lib/env";
import { sanitizeFilename } from "@/lib/files";
import { fail, ok, type ActionResult } from "@/lib/result";
import { SNIFF_BYTES, UPLOADS, type UploadKind } from "@/lib/uploads";
import { createBrowserSupabase } from "@/server/supabase/browser";

export type Uploaded = { path: string; name: string };

/**
 * Checks a chosen file and sends it straight to storage as the signed-in member; storage policies
 * decide whether the folder is allowed. The server action that receives the path checks it again.
 * `folder` defaults to the member's own folder; `sub` adds a fixed folder below it.
 */
export async function uploadFile(
  kind: UploadKind,
  file: File,
  opts: {
    folder?: string;
    sub?: string;
    onProgress?: (percent: number) => void;
  } = {},
): Promise<ActionResult<Uploaded>> {
  const spec = UPLOADS[kind];
  if (file.size === 0) return fail("invalid_input", "Empty file");
  if (file.size > spec.maxBytes) return fail("file_too_large", "Too large");
  const head = new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer());
  const mime = spec.detect(head);
  if (!mime) return fail("file_type", "Unsupported file type");

  const { data } = await createBrowserSupabase().auth.getSession();
  if (!data.session) return fail("unauthorized", "Sign in required");
  const base = opts.folder ?? data.session.user.id;
  const folder = opts.sub ? `${base}/${opts.sub}` : base;
  const name = sanitizeFilename(file.name);
  const path = `${folder}/${crypto.randomUUID()}-${name}`;

  const env = publicEnv();
  // XMLHttpRequest, because fetch cannot report how much of a large file has been sent
  const status = await new Promise<number>((done) => {
    const xhr = new XMLHttpRequest();
    xhr.open(
      "POST",
      `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${spec.bucket}/${path}`,
    );
    xhr.setRequestHeader(
      "authorization",
      `Bearer ${data.session.access_token}`,
    );
    xhr.setRequestHeader("apikey", env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
    xhr.setRequestHeader("content-type", mime);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable)
        opts.onProgress?.(Math.round((ev.loaded / ev.total) * 100));
    };
    xhr.onload = () => done(xhr.status);
    xhr.onerror = () => done(0);
    xhr.onabort = () => done(0);
    xhr.send(file);
  });
  if (status < 200 || status >= 300)
    return fail(
      status === 413 ? "file_too_large" : "upload_failed",
      `Storage answered ${status}`,
    );
  return ok({ path, name });
}
