import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export function flattenKeys(obj, prefix = "") {
  return Object.entries(obj).flatMap(([key, value]) =>
    value !== null && typeof value === "object"
      ? flattenKeys(value, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

function load(locale) {
  return JSON.parse(
    readFileSync(
      new URL(`../messages/${locale}.json`, import.meta.url),
      "utf8",
    ),
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const en = new Set(flattenKeys(load("en")));
  const fr = new Set(flattenKeys(load("fr")));
  const missingInFr = [...en].filter((k) => !fr.has(k));
  const missingInEn = [...fr].filter((k) => !en.has(k));
  if (missingInFr.length || missingInEn.length) {
    console.error("i18n key mismatch");
    for (const k of missingInFr) console.error(`  missing in fr: ${k}`);
    for (const k of missingInEn) console.error(`  missing in en: ${k}`);
    process.exit(1);
  }
  console.log(`i18n OK (${en.size} keys in both locales)`);
}
