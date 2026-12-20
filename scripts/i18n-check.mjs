import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export function flattenKeys(obj, prefix = "") {
  return Object.entries(obj).flatMap(([key, value]) =>
    value !== null && typeof value === "object"
      ? flattenKeys(value, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

export function flatten(obj, prefix = "") {
  return Object.fromEntries(
    Object.entries(obj).flatMap(([key, value]) =>
      value !== null && typeof value === "object"
        ? Object.entries(flatten(value, `${prefix}${key}.`))
        : [[`${prefix}${key}`, value]],
    ),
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
  // beta locales are partial: they may only contain keys that exist in en, and must keep placeholders
  const BETA = ["pt", "ar"];
  const enFlat = flatten(load("en"));
  let bad = false;
  for (const l of BETA) {
    const flat = flatten(load(l));
    for (const [k, v] of Object.entries(flat)) {
      if (!(k in enFlat)) {
        console.error(`  ${l}: unknown key ${k}`);
        bad = true;
        continue;
      }
      const ph = (x) =>
        (String(x).match(/\{\w+\}|<\/?\w+>/g) ?? []).sort().join();
      if (ph(v) !== ph(enFlat[k])) {
        console.error(`  ${l}: placeholders differ in ${k}`);
        bad = true;
      }
    }
    console.log(
      `  ${l} (beta): ${Object.keys(flat).length}/${en.size} keys, rest falls back to English`,
    );
  }
  if (bad) process.exit(1);
  console.log(`i18n OK (${en.size} keys in both locales)`);
}
