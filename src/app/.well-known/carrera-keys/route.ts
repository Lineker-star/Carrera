import { NextResponse } from "next/server";
import { publicJwk } from "@/lib/credentials";
import { serverEnv } from "@/server/env";

/** Public verification key so anyone can validate credentials offline. */
export function GET() {
  const env = serverEnv();
  if (!env.CREDENTIAL_SIGNING_KEY) return NextResponse.json({ keys: [] });
  return NextResponse.json(
    {
      keys: [
        {
          ...publicJwk(env.CREDENTIAL_SIGNING_KEY),
          kid: env.CREDENTIAL_KEY_ID,
          alg: "EdDSA",
          use: "sig",
        },
      ],
    },
    { headers: { "cache-control": "public, max-age=3600" } },
  );
}
