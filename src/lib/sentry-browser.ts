// Browser error reporting. The SDK is a separate chunk fetched only when an error occurs and a DSN
// is configured, so it never counts against the first-load JS budget.
let ready: Promise<typeof import("@sentry/nextjs")> | undefined;

function load() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return undefined;
  ready ??= import("@sentry/nextjs").then((Sentry) => {
    Sentry.init({
      dsn,
      environment: process.env.NODE_ENV,
      tracesSampleRate: 0,
      beforeSend(event) {
        if (event.request) {
          delete event.request.cookies;
          delete event.request.headers;
        }
        delete event.user;
        return event;
      },
    });
    return Sentry;
  });
  return ready;
}

export function reportError(error: unknown) {
  void load()?.then((Sentry) => Sentry.captureException(error));
}

/** Hooks window-level errors; cheap when no DSN is set. */
export function installGlobalErrorReporting() {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  window.addEventListener("error", (e) => reportError(e.error ?? e.message));
  window.addEventListener("unhandledrejection", (e) => reportError(e.reason));
}
