import "server-only";
import { after } from "next/server";
import { createLooseAdminClient } from "./loose";

/**
 * Deletes photo files that no visible post uses: removed posts, deleted groups, purged accounts and
 * uploads abandoned for a day. The database decides which files qualify. Never throws.
 */
export async function sweepPostPhotos(limit = 100): Promise<number> {
  try {
    const db = createLooseAdminClient();
    const { data } = await db.rpc("unused_post_photos", { p_limit: limit });
    const paths = (data ?? []) as string[];
    if (paths.length === 0) return 0;
    const { error } = await db.storage.from("post-media").remove(paths);
    return error ? 0 : paths.length;
  } catch {
    // the scheduled worker retries
    return 0;
  }
}

/** Runs the sweep once the response is sent, so a removed photo goes offline right away. */
export function sweepPostPhotosAfter() {
  after(() => sweepPostPhotos());
}
