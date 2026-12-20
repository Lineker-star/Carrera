// Regenerates PWA/app icons from public/icons/icon.svg. Needs `sharp`
// (resolved from pnpm's store because it is only a Next.js optional dep):
//   node scripts/generate-icons.mjs
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const store = join(process.cwd(), "node_modules", ".pnpm");
const dir = readdirSync(store).find((d) => d.startsWith("sharp@"));
const sharp = createRequire(join(store, dir, "node_modules", "sharp", "x.js"))(
  "sharp",
);

const svg = readFileSync("public/icons/icon.svg");
const maskable = Buffer.from(
  svg
    .toString()
    .replace('rx="112"', 'rx="0"')
    .replace(
      /<path d="M388[^>]*\/>/,
      (m) =>
        `<g transform="translate(256 256) scale(0.8) translate(-256 -256)">${m}`,
    )
    .replace(/(transform="translate\(-48 0\)"\/>)/, "$1</g>"),
);

await sharp(svg).resize(192, 192).png().toFile("public/icons/icon-192.png");
await sharp(svg).resize(512, 512).png().toFile("public/icons/icon-512.png");
await sharp(maskable)
  .resize(512, 512)
  .png()
  .toFile("public/icons/maskable-512.png");
await sharp(svg).resize(180, 180).png().toFile("src/app/apple-icon.png");
await sharp(svg).resize(64, 64).png().toFile("src/app/icon.png");
console.log("icons generated");
