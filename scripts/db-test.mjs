// Runs supabase/tests/*.test.sql.
// - With Docker: `supabase test db` (pg_prove).
// - Without Docker: executes each file against the LINKED staging project
//   inside its own transaction (each file ends in ROLLBACK, so nothing persists)
//   and parses the TAP output.
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";

const hasDocker = spawnSync("docker", ["info"], { shell: true }).status === 0;
if (hasDocker) {
  const r = spawnSync("supabase", ["test", "db"], {
    stdio: "inherit",
    shell: true,
  });
  process.exit(r.status ?? 1);
}

console.log(
  "Docker not available: running pgTAP against the linked staging project (rolled back).",
);
let failed = 0;
for (const f of readdirSync("supabase/tests")
  .filter((n) => n.endsWith(".test.sql"))
  .sort()) {
  const r = spawnSync(
    "supabase",
    ["db", "query", "--linked", "-f", `supabase/tests/${f}`],
    {
      encoding: "utf8",
      shell: true,
    },
  );
  const out = (r.stdout ?? "") + (r.stderr ?? "");
  // The query tool only returns the last statement. Each test file ends with
  // finish(): it returns no rows when every planned test passed (the tool then
  // shows the last "ok N" line), otherwise
  // diagnostics ("# Failed test ...", "# Looks like you planned ...").
  let rows = null;
  try {
    const text = r.stdout ?? "";
    rows = JSON.parse(
      text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
    ).rows;
  } catch {
    /* handled below */
  }
  const diagnostics = (rows ?? [])
    .flatMap((row) => Object.values(row))
    .map(String)
    .filter((l) => !/^ok \d+/.test(l));
  if (r.status !== 0 || rows === null || diagnostics.length) {
    console.error(`${f}: FAILED\n${diagnostics.join("\n") || out}`);
    failed++;
  } else {
    console.log(`${f}: all planned tests passed`);
  }
}
process.exit(failed ? 1 : 0);
