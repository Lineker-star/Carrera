import "server-only";
import { after } from "next/server";
import { createLooseAdminClient } from "./loose";

/** Each bucket and the database function that lists the files nothing refers to any more. */
const SWEEPS = [
  ["post-media", "unused_post_photos"],
  ["message-files", "unused_message_files"],
] as const;

/**
 * Deletes stored files that nothing visible uses: photos of removed posts, files of deleted
 * conversations or accounts, and uploads abandoned for a day. The database decides. Never throws.
 */
export async function sweepUnusedFiles(limit = 100): Promise<number> {
  const db = createLooseAdminClient();
  const counts = await Promise.all(
    SWEEPS.map(async ([bucket, fn]) => {
      try {
        const { data } = await db.rpc(fn, { p_limit: limit });
        const paths = (data ?? []) as string[];
        if (paths.length === 0) return 0;
        const { error } = await db.storage.from(bucket).remove(paths);
        return error ? 0 : paths.length;
      } catch {
        // the scheduled worker retries
        return 0;
      }
    }),
  );
  return counts.reduce((a, b) => a + b, 0);
}

/** Runs the sweep once the response is sent, so a removed photo goes offline right away. */
export function sweepUnusedFilesAfter() {
  after(async () => {
    try {
      await sweepUnusedFiles();
    } catch {
      // no service key here (local development)
    }
  });
}
