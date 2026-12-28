// Joins four paintings into the climb of the 66 days, bottom to top: pond, bridge,
// bamboo, summit. Written as strips, because Android shrinks pictures taller than 2048.
//
//   node scripts/generate-climb.mjs <folder with sharp in node_modules>
//
// `RISE` in src/components/bloom/journey/climb.ts is the height divided by the width.
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const sharp = createRequire(path.join(path.resolve(process.argv[2] ?? ROOT), "x.js"))("sharp");
const W = 1024;
const OVER = 200;
const STRIPS = 4;
const SCENES = ["summit", "bamboo", "dawn", "pond"];
const H = SCENES.length * W - (SCENES.length - 1) * OVER;

const svg = (w, h, inside) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${inside}</svg>`);
// Each picture's top fades in over the foot of the one above it.
const fade = svg(W, W, `<defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-opacity="0"/><stop offset="${OVER / W}" stop-opacity="1"/></linearGradient></defs><rect width="${W}" height="${W}" fill="url(#g)"/>`);
const layers = [];
for (const [i, name] of SCENES.entries()) {
	const picture = sharp(path.join(ROOT, "assets/scenes", `${name}.webp`)).resize(W, W).ensureAlpha();
	layers.push({ input: await (i ? picture.composite([{ input: fade, blend: "dest-in" }]) : picture).png().toBuffer(), left: 0, top: i * (W - OVER) });
}
// Mist where two places meet: [x, y, across, high, strength] around the seam.
const PUFFS = [[80, 10, 330, 60, 0.75], [420, -28, 300, 50, 0.6], [760, 22, 360, 66, 0.75], [980, -20, 260, 54, 0.6], [250, 62, 380, 46, 0.5], [620, 74, 300, 40, 0.45]];
const TINT = ["#F6E7D3", "#FBD3D6", "#D9F0EC"];
const mist = TINT.map((color, i) => PUFFS.map(([x, y, rx, ry, o]) => `<ellipse cx="${i % 2 ? W - x : x}" cy="${(i + 1) * (W - OVER) + OVER * 0.45 + y}" rx="${rx}" ry="${ry}" fill="${color}" fill-opacity="${o}"/>`).join("")).join("");
layers.push({ input: await sharp(svg(W, H, mist)).blur(26).png().toBuffer(), left: 0, top: 0 });

const whole = await sharp({ create: { width: W, height: H, channels: 3, background: "#0B1430" } }).composite(layers).png().toBuffer();
for (let i = 0; i < STRIPS; i++) {
	const top = Math.round((H * i) / STRIPS);
	const info = await sharp(whole).extract({ left: 0, top, width: W, height: Math.round((H * (i + 1)) / STRIPS) - top }).webp({ quality: 80 }).toFile(path.join(ROOT, "assets/scenes", `climb-${i + 1}.webp`));
	console.log(`climb-${i + 1}`, `${info.width}x${info.height}`, `${Math.round(info.size / 1024)} KB`);
}
console.log("RISE", H / W);
