import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const iconsDir = join(root, "public", "icons");
const appDir = join(root, "src", "app");

const outputs = [
  { input: "icon.svg", output: "icon-192x192.png", size: 192 },
  { input: "icon.svg", output: "icon-512x512.png", size: 512 },
  { input: "icon-maskable.svg", output: "icon-maskable-512x512.png", size: 512 },
];

for (const { input, output, size } of outputs) {
  const svg = await readFile(join(iconsDir, input));
  const png = await sharp(svg).resize(size, size).png().toBuffer();
  await writeFile(join(iconsDir, output), png);
}

const iconSvg = await readFile(join(iconsDir, "icon.svg"));

const [icon32, appleIcon180] = await Promise.all([
  sharp(iconSvg).resize(32, 32).png().toBuffer(),
  sharp(iconSvg).resize(180, 180).png().toBuffer(),
]);

await Promise.all([
  writeFile(join(appDir, "icon.png"), icon32),
  writeFile(join(appDir, "apple-icon.png"), appleIcon180),
]);

console.log("Generated PWA icons.");
