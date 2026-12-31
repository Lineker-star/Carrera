// Usage: node scripts/check-db-types.mjs <committed.ts> <generated.ts>
// Compares the names (tables, columns, functions, arguments) in two generated Supabase type files.
// A plain diff does not work: the hosted and local generators format the same schema differently.
import { readFileSync } from "node:fs";

function names(file) {
  const src = readFileSync(file, "utf8");
  const from = src.search(/^ {2}public: \{/m);
  if (from < 0) throw new Error(`${file}: no public schema found`);
  const counts = new Map();
  for (const m of src
    .slice(from)
    .matchAll(/(?<![\w"'])([a-z_][a-z0-9_]*)\??:/g))
    counts.set(m[1], (counts.get(m[1]) ?? 0) + 1);
  return counts;
}

const [a, b] = process.argv.slice(2).map(names);
const missing = [...b.keys()].filter((k) => !a.has(k));
const extra = [...a.keys()].filter((k) => !b.has(k));
if (missing.length) console.error(`Missing: ${missing.join(", ")}`);
if (extra.length)
  console.error(`No longer in the database: ${extra.join(", ")}`);
if (missing.length || extra.length) {
  console.error("Run `pnpm db:types` and commit the result.");
  process.exit(1);
}
console.log(`Types are up to date (${b.size} names).`);
