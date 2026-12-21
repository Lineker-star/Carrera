import { serverEnv } from "@/server/env";

/** Digital Asset Links: lets the Android (TWA) build open carrera links without a browser bar. */
export function GET() {
  const env = serverEnv();
  const fingerprints = (env.ANDROID_SHA256_FINGERPRINTS ?? "")
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);
  const body = fingerprints.length
    ? [
        {
          relation: ["delegate_permission/common.handle_all_urls"],
          target: {
            namespace: "android_app",
            package_name: env.ANDROID_PACKAGE_NAME,
            sha256_cert_fingerprints: fingerprints,
          },
        },
      ]
    : [];
  return Response.json(body, {
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}
