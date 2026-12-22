// Generates the browser favicon set from the logo mark: transparent background, tight crop.
//   node scripts/generate-favicon.mjs
import { createRequire } from "node:module";
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const store = join(process.cwd(), "node_modules", ".pnpm");
const dir = readdirSync(store).find((d) => d.startsWith("sharp@"));
const sharp = createRequire(join(store, dir, "node_modules", "sharp", "x.js"))(
  "sharp",
);

const body = `<defs><linearGradient id="g" x1="90" y1="430" x2="450" y2="80" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#F4C430"/><stop offset="1" stop-color="#00BFA6"/></linearGradient></defs>
<path d="M388 154A165 165 0 1 0 388 358" fill="none" stroke="url(#g)" stroke-width="72" stroke-linecap="round"/>
<path d="M277 331l64-75 43 43 75-96" fill="none" stroke="url(#g)" stroke-width="52" stroke-linecap="round" stroke-linejoin="round" transform="translate(-48 0)"/>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="14 56 484 400">${body}</svg>`;
writeFileSync("src/app/icon.svg", svg);

// square canvas, mark centred, so the favicon fills the tab icon
const square = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -14 540 540">${body}</svg>`,
);
const sizes = [16, 32, 48];
const pngs = await Promise.all(
  sizes.map((s) => sharp(square).resize(s, s).png().toBuffer()),
);
// ICO container with embedded PNG images
const head = Buffer.alloc(6);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = 6 + 16 * sizes.length;
const entries = pngs.map((p, i) => {
  const e = Buffer.alloc(16);
  e[0] = sizes[i];
  e[1] = sizes[i];
  e.writeUInt16LE(1, 4);
  e.writeUInt16LE(32, 6);
  e.writeUInt32LE(p.length, 8);
  e.writeUInt32LE(offset, 12);
  offset += p.length;
  return e;
});
writeFileSync(
  "src/app/favicon.ico",
  Buffer.concat([head, ...entries, ...pngs]),
);
await sharp(square).resize(96, 96).png().toFile("src/app/icon.png");
console.log("favicon generated");
