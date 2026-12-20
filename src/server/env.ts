import "server-only";
import { parseServerEnv, type ServerEnv } from "@/lib/env";

let cached: ServerEnv | undefined;

/** Validated server-only environment (never import from client code). */
export function serverEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}
