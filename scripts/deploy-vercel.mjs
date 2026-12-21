// Links the repo to a Vercel project, uploads production env vars from .env.production.local and deploys.
// Usage (PowerShell):
//   $env:VERCEL_TOKEN = "<token from https://vercel.com/account/tokens>"
//   node scripts/deploy-vercel.mjs --site-url https://your-domain.com [--no-deploy]
// Optional: VERCEL_SCOPE (team slug, default below), VERCEL_PROJECT (default "carrera").
// Secrets are sent through stdin (never on the command line) and marked sensitive when not NEXT_PUBLIC_*.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const token = process.env.VERCEL_TOKEN;
const scope = process.env.VERCEL_SCOPE || "megajtechnologies-3208s-projects";
const project = process.env.VERCEL_PROJECT || "carrera";
const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const siteUrl = arg("--site-url");

if (!token) {
  console.error(
    "Set VERCEL_TOKEN first (create one at https://vercel.com/account/tokens).",
  );
  process.exit(1);
}
if (!siteUrl || !/^https:\/\/[^/\s]+$/.test(siteUrl)) {
  console.error(
    "Pass --site-url https://your-domain.com (no trailing slash, https only).",
  );
  process.exit(1);
}

const vercel = (cliArgs, input) => {
  const r = spawnSync(
    "pnpm",
    ["dlx", "vercel@latest", ...cliArgs, "--token", token, "--scope", scope],
    { input, encoding: "utf8", shell: process.platform === "win32" },
  );
  if (r.status !== 0) {
    console.error(
      (r.stderr || r.stdout || "").replace(token, "***").slice(-1500),
    );
    throw new Error(`vercel ${cliArgs[0]} failed`);
  }
  return r.stdout;
};

function parseEnv(file) {
  const out = {};
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (!m) continue;
    let v = m[2].trim();
    if (/^(".*"|'.*')$/.test(v)) v = v.slice(1, -1);
    if (v) out[m[1]] = v;
  }
  return out;
}

const env = parseEnv(".env.production.local");
env.NEXT_PUBLIC_SITE_URL = siteUrl;
for (const required of [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "CRON_SECRET",
  "CREDENTIAL_SIGNING_KEY",
  "ANALYTICS_SALT",
]) {
  if (!env[required])
    throw new Error(`${required} is missing from .env.production.local`);
}
if ("ALLOW_MOCK_PAYMENTS" in env) delete env.ALLOW_MOCK_PAYMENTS; // never enable mock payments in production

console.log(`Linking project "${project}" in scope "${scope}"…`);
vercel(["link", "--yes", "--project", project]);

for (const [key, value] of Object.entries(env)) {
  const publicVar = key.startsWith("NEXT_PUBLIC_");
  const flags = [
    "env",
    "add",
    key,
    "production",
    "--force",
    ...(publicVar ? [] : ["--sensitive"]),
  ];
  vercel(flags, value);
  console.log(`  set ${key}${publicVar ? "" : " (sensitive)"}`);
}

if (args.includes("--no-deploy")) {
  console.log("Environment uploaded. Skipping deploy (--no-deploy).");
} else {
  console.log("Deploying to production…");
  const out = vercel(["deploy", "--prod", "--yes"]);
  console.log(out.trim().split("\n").slice(-3).join("\n"));
}
