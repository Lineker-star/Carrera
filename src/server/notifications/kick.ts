import "server-only";
import { after } from "next/server";

let lastRun = 0;
const GAP_MS = 3000;

/**
 * Sends pending emails and pushes right after the current response, so nobody waits for the scheduled
 * worker (GitHub Actions schedules are often hours late). Rows are claimed, so overlapping runs are safe;
 * failed rows back off in SQL. The scheduled worker still picks up alerts created by database jobs.
 */
export function kickDelivery() {
  try {
    after(async () => {
      if (Date.now() - lastRun < GAP_MS)
        await new Promise((r) => setTimeout(r, GAP_MS));
      lastRun = Date.now();
      try {
        const { deliverNotifications } = await import("./deliver");
        await deliverNotifications(20);
      } catch {
        // the scheduled worker retries
      }
    });
  } catch {
    // called outside a request (scripts, tests)
  }
}
