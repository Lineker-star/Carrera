/**
 * Security headers (MASTER_SPEC §15). The CSP is built per request in `proxy.ts` so scripts can
 * carry a nonce; the static headers are applied to every route through `next.config.ts`.
 */

export function buildCsp({
  nonce,
  isDev,
  supabaseUrl,
}: {
  nonce: string;
  isDev: boolean;
  supabaseUrl?: string;
}): string {
  const sb = supabaseUrl ? new URL(supabaseUrl) : null;
  const sbHttp = sb ? `https://${sb.host}` : "";
  const sbWs = sb ? `wss://${sb.host}` : "";
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],
    // inline style attributes (React style props, Tailwind arbitrary values) are low risk
    // dev injects <style> tags for hot reload; production ships CSS files only
    "style-src": isDev
      ? ["'self'", "'unsafe-inline'"]
      : ["'self'", `'nonce-${nonce}'`],
    "style-src-attr": ["'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", sbHttp].filter(Boolean),
    "font-src": ["'self'"],
    "connect-src": [
      "'self'",
      sbHttp,
      sbWs,
      "https://*.ingest.sentry.io",
      "https://*.ingest.de.sentry.io",
      ...(isDev ? ["ws:", "http:"] : []),
    ].filter(Boolean),
    "frame-src": ["https://challenges.cloudflare.com"],
    "worker-src": ["'self'"],
    "manifest-src": ["'self'"],
    "media-src": ["'self'", "blob:", sbHttp].filter(Boolean),
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const parts = Object.entries(directives).map(
    ([k, v]) => `${k} ${v.join(" ")}`,
  );
  if (!isDev) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}

/** Headers that do not depend on the request. */
export const STATIC_SECURITY_HEADERS: { key: string; value: string }[] = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];
